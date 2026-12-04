/* backend/controllers/chatController.js */
import models from '../models/index.js';
import { Op } from 'sequelize';
import { io } from '../server.js';
import { uploadVideoToCloudinary } from '../services/cloudinaryService.js';
import { sendChatReplyEmail, sendNewClientMessageEmail } from '../services/emailService.js';
import { createNotification } from '../services/notificationService.js';
import { assignAutoLeadToUser } from '../services/leadRouterService.js';
import { emitToAdmins } from '../services/socketBus.js';
import { sanitizePlainText } from '../utils/sanitizer.js';

const { User, Message, UploadLog } = models;

const notifyUserIfNeeded = async (senderId, receiverId, content, { sendEmail = true } = {}) => {
  try {
    const sender = await User.findByPk(senderId);
    const receiver = await User.findByPk(receiverId);

    if (!sender || !receiver) return;

    if (sender.role === 'trainer' || sender.role === 'admin') {
      // Enviar correo de notificación de respuesta (sin el contenido del mensaje)
      if (sendEmail) {
        sendChatReplyEmail(receiver.email).catch(e => console.error('Error enviando email:', e));
      }

      // Enviar notificación push (CON el contenido del mensaje)
      createNotification(receiver.id, {
        type: 'chat_message',
        title: `Nuevo mensaje de ${sender.name || sender.username}`,
        message: content,
        data: { url: '/asesoria' }
      }).catch(e => console.error('Error enviando push:', e));
    } else {
      // Es un cliente escribiendo al entrenador o admin
      if (sendEmail) {
        sendNewClientMessageEmail(receiver.email).catch(e => console.error('Error enviando email:', e));
      }
      
      createNotification(receiver.id, {
        type: 'chat_message',
        title: `Nuevo mensaje de cliente: ${sender.name || sender.username}`,
        message: content,
        data: { url: '/trainerPanel' }
      }).catch(e => console.error('Error enviando push:', e));

      // También notificamos a todos los admins
      const admins = await User.findAll({ where: { role: 'admin' } });
      admins.forEach(admin => {
        if (admin.id.toString() !== receiver.id.toString()) { // Si el receptor no es ya este admin
          createNotification(admin.id, {
            type: 'chat_message',
            pushPurpose: null,
            title: `Mensaje de cliente: ${sender.name || sender.username}`,
            message: content,
            data: { url: '/trainerPanel' }
          }).catch(e => console.error('Error enviando push a admin:', e));
        }
      });
    }
  } catch (error) {
    console.error('Error en notifyUserIfNeeded:', error);
  }
};

export const getTrainerInfo = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const client = await User.findByPk(userId, {
      attributes: ['id', 'role', 'trainer_id', 'lead_trainer_id'],
    });

    if (!client) {
      return res.status(404).json({ message: 'Usuario no encontrado.' });
    }

    const activeCoachId = client.trainer_id || client.lead_trainer_id;

    if (activeCoachId) {
      const trainer = await User.findByPk(activeCoachId, {
        attributes: ['id', 'username', 'name', 'profile_image_url', 'lastSeen', 'role']
      });
      if (trainer) {
        return res.status(200).json({
          ...trainer.toJSON(),
          role: trainer.role === 'admin' ? 'user' : trainer.role,
          isUnassignedLead: false,
        });
      }
    }

    // Prospecto aún sin entrenador asignado: no asignar turno hasta que envíe su primer mensaje real
    return res.status(200).json({
      id: null,
      username: 'asesoria',
      name: 'Asesoría Pro Fitness Glass',
      profile_image_url: '/logo.webp',
      role: 'coordinator',
      isUnassignedLead: true,
    });
  } catch (error) {
    console.error('Error al obtener info del entrenador:', error);
    next(error);
  }
};

export const getChatHistory = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { otherUserId } = req.params;

    const [requestor, targetUser] = await Promise.all([
      User.findByPk(userId, { attributes: ['id', 'role', 'trainer_id', 'lead_trainer_id'] }),
      otherUserId && otherUserId !== 'null' && otherUserId !== 'auto'
        ? User.findByPk(otherUserId, { attributes: ['id', 'role', 'trainer_id', 'lead_trainer_id'] })
        : Promise.resolve(null),
    ]);

    const isAdmin = requestor && requestor.role === 'admin';
    const isTrainer = requestor && requestor.role === 'trainer';

    if (
      isTrainer &&
      targetUser &&
      ((targetUser.trainer_id && String(targetUser.trainer_id) !== String(userId)) ||
        (!targetUser.trainer_id && targetUser.lead_trainer_id && String(targetUser.lead_trainer_id) !== String(userId)))
    ) {
      return res.status(403).json({ message: 'No tienes permiso para ver la conversación de este alumno.' });
    }

    if (!isAdmin && !isTrainer && (otherUserId === 'null' || otherUserId === 'auto' || !otherUserId)) {
      if (!requestor?.trainer_id && !requestor?.lead_trainer_id) {
        return res.status(200).json([]);
      }
    }

    let whereCondition;
    let shouldAutoHealProspect = false;

    if (isAdmin) {
      const trainersAndAdmins = await User.findAll({
        where: { role: { [Op.in]: ['admin', 'trainer'] } },
        attributes: ['id']
      });
      const trainerAdminIds = trainersAndAdmins.map(u => u.id);

      whereCondition = {
        [Op.or]: [
          { sender_id: otherUserId, receiver_id: { [Op.in]: trainerAdminIds } },
          { sender_id: { [Op.in]: trainerAdminIds }, receiver_id: otherUserId }
        ]
      };
      shouldAutoHealProspect = Boolean(targetUser && targetUser.role === 'user' && !targetUser.trainer_id);
    } else if (isTrainer) {
      if (targetUser && targetUser.role === 'user' && !targetUser.trainer_id && !targetUser.lead_trainer_id) {
        const trainersAndAdmins = await User.findAll({
          where: { role: { [Op.in]: ['admin', 'trainer'] } },
          attributes: ['id']
        });
        const trainerAdminIds = trainersAndAdmins.map(u => u.id);
        whereCondition = {
          [Op.or]: [
            { sender_id: otherUserId, receiver_id: { [Op.in]: trainerAdminIds } },
            { sender_id: { [Op.in]: trainerAdminIds }, receiver_id: otherUserId }
          ]
        };
        shouldAutoHealProspect = true;
      } else {
        // Cliente o consulta asignada a este entrenador: hilo estricto 1-a-1
        whereCondition = {
          [Op.or]: [
            { sender_id: userId, receiver_id: otherUserId },
            { sender_id: otherUserId, receiver_id: userId }
          ]
        };
        shouldAutoHealProspect = Boolean(targetUser && targetUser.role === 'user' && targetUser.lead_trainer_id);
      }
    } else if (requestor && (requestor.trainer_id || requestor.lead_trainer_id)) {
      // Cliente o consulta asignada a un entrenador concreto: hilo estricto 1-a-1 sin mezclar mensajes previos
      const assignedCoachId = requestor.trainer_id || requestor.lead_trainer_id;
      whereCondition = {
        [Op.or]: [
          { sender_id: userId, receiver_id: assignedCoachId },
          { sender_id: assignedCoachId, receiver_id: userId }
        ]
      };
      shouldAutoHealProspect = Boolean(requestor.role === 'user' && !requestor.trainer_id);
    } else {
      const trainersAndAdmins = await User.findAll({
        where: { role: { [Op.in]: ['admin', 'trainer'] } },
        attributes: ['id']
      });
      const trainerAdminIds = trainersAndAdmins.map(u => u.id);

      if (trainerAdminIds.includes(parseInt(otherUserId, 10))) {
        whereCondition = {
          [Op.or]: [
            { sender_id: userId, receiver_id: { [Op.in]: trainerAdminIds } },
            { sender_id: { [Op.in]: trainerAdminIds }, receiver_id: userId }
          ]
        };
        shouldAutoHealProspect = Boolean(requestor && requestor.role === 'user');
      } else {
        whereCondition = {
          [Op.or]: [
            { sender_id: userId, receiver_id: otherUserId },
            { sender_id: otherUserId, receiver_id: userId }
          ]
        };
      }
    }

    // Auto-curación solo para prospectos sin entrenador asignado
    if (shouldAutoHealProspect) {
      try {
        const trainersAndAdmins = await User.findAll({
          where: { role: { [Op.in]: ['admin', 'trainer'] } },
          attributes: ['id']
        });
        const trainerAdminIds = trainersAndAdmins.map(u => u.id);

        const isCallerStaff = Boolean(isAdmin || isTrainer);
        const prospectUserId = isCallerStaff ? parseInt(otherUserId, 10) : userId;
        const pinnedLeadCoachId = isCallerStaff
          ? (targetUser?.lead_trainer_id || null)
          : (requestor?.lead_trainer_id || null);
        const targetTrainerId = pinnedLeadCoachId || (
          isCallerStaff
            ? userId
            : (trainerAdminIds.includes(parseInt(otherUserId, 10)) ? parseInt(otherUserId, 10) : (trainerAdminIds[0] || parseInt(otherUserId, 10)))
        );
        const matchCoachIds = pinnedLeadCoachId ? [pinnedLeadCoachId] : trainerAdminIds;

        if (prospectUserId && targetTrainerId && prospectUserId !== targetTrainerId) {
          const lastProspectMsg = await Message.findOne({
            where: {
              sender_id: prospectUserId,
              receiver_id: { [Op.in]: matchCoachIds }
            },
            order: [['created_at', 'DESC']]
          });

          if (lastProspectMsg && !lastProspectMsg.is_closed) {
            const hasReplyAfter = await Message.count({
              where: {
                receiver_id: prospectUserId,
                created_at: { [Op.gt]: lastProspectMsg.created_at },
                [Op.or]: [
                  { attachment_type: 'bot_reply' },
                  { sender_id: { [Op.in]: matchCoachIds } }
                ]
              }
            });

            if (hasReplyAfter === 0) {
              const replySenderId = pinnedLeadCoachId || (trainerAdminIds.includes(lastProspectMsg.receiver_id)
                ? lastProspectMsg.receiver_id
                : targetTrainerId);
              console.log('[BOT] Auto-generating missing bot reply in getChatHistory for user:', prospectUserId);
              const botContent = "Hola, tus mensajes son totalmente privados. Recibirás respuesta de tu entrenador en un máximo de 2 horas por lo general. Se te avisará por correo o [notificaciones push] cuando esto suceda.";
              const botMsg = await Message.create({
                sender_id: replySenderId,
                receiver_id: prospectUserId,
                content: botContent,
                attachment_type: 'bot_reply',
                created_at: new Date(new Date(lastProspectMsg.created_at).getTime() + 1000)
              });

              if (io) {
                const populated = await Message.findByPk(botMsg.id, {
                  include: [{ model: User, as: 'Sender', attributes: ['id', 'name', 'username', 'profile_image_url', 'role'] }]
                });
                io.to(prospectUserId.toString()).emit('chat_message', populated);
                io.to(replySenderId.toString()).emit('chat_message', populated);
              }
            }
          }
        }
      } catch (e) {
        console.error('[BOT] Error in getChatHistory auto-heal:', e);
      }
    }

    if (requestor && requestor.role === 'user') {
      whereCondition = {
        [Op.and]: [
          whereCondition,
          { [Op.or]: [{ is_closed: false }, { is_closed: null }] }
        ]
      };
    }

    const messages = await Message.findAll({
      where: whereCondition,
      order: [['created_at', 'ASC']],
      include: [
        { model: User, as: 'Sender', attributes: ['id', 'name', 'username', 'profile_image_url', 'role'] }
      ]
    });

    res.status(200).json(messages);
  } catch (error) {
    console.error('Error al obtener historial de chat:', error);
    next(error);
  }
};

export const sendMessage = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { receiverId: rawReceiverId, content } = req.body;

    const cleanContent = sanitizePlainText(content);
    if (!cleanContent) {
      return res.status(400).json({ message: 'El contenido del mensaje es obligatorio.' });
    }

    const requestor = await User.findByPk(userId);
    if (!requestor) {
      return res.status(404).json({ message: 'Usuario no encontrado.' });
    }

    let effectiveReceiverId = rawReceiverId;
    let assignedTrainerPayload = null;

    if (requestor.role !== 'trainer' && requestor.role !== 'admin') {
      const existingCoachId = requestor.trainer_id || requestor.lead_trainer_id;
      if (existingCoachId) {
        effectiveReceiverId = existingCoachId;
      } else {
        const assigned = await assignAutoLeadToUser(userId);
        if (!assigned?.trainer?.id) {
          return res.status(503).json({ message: 'No hay entrenadores disponibles en este momento.' });
        }
        effectiveReceiverId = assigned.trainer.id;
        requestor.lead_trainer_id = assigned.trainer.id;
        assignedTrainerPayload = {
          ...assigned.trainer.toJSON(),
          role: assigned.trainer.role === 'admin' ? 'user' : assigned.trainer.role,
          isUnassignedLead: false,
        };
      }
    }

    if (!effectiveReceiverId || effectiveReceiverId === 'null' || effectiveReceiverId === 'auto') {
      return res.status(400).json({ message: 'Faltan datos para enviar el mensaje.' });
    }

    const newMessage = await Message.create({
      sender_id: userId,
      receiver_id: effectiveReceiverId,
      content: cleanContent
    });

    const populatedMessage = await Message.findByPk(newMessage.id, {
      include: [
        { model: User, as: 'Sender', attributes: ['id', 'name', 'username', 'profile_image_url', 'role'] }
      ]
    });

    const admins = await User.findAll({ where: { role: 'admin' }, attributes: ['id'] });

    if (io) {
      io.to(String(effectiveReceiverId)).emit('chat_message', populatedMessage);
      if (assignedTrainerPayload) {
        io.to(String(effectiveReceiverId)).emit('chat_message', { type: 'refresh' });
      }
      admins.forEach(admin => {
        if (String(admin.id) !== String(effectiveReceiverId) && String(admin.id) !== String(userId)) {
          io.to(String(admin.id)).emit('chat_message', populatedMessage);
          if (assignedTrainerPayload) {
            io.to(String(admin.id)).emit('chat_message', { type: 'refresh' });
          }
        }
      });
    }

    notifyUserIfNeeded(userId, effectiveReceiverId, cleanContent);

    // Si un cliente escribe, sus mensajes previos recibidos quedan automáticamente leídos
    if (requestor.role !== 'trainer' && requestor.role !== 'admin') {
      try {
        const coachId = requestor.trainer_id || requestor.lead_trainer_id || effectiveReceiverId;
        if (coachId) {
          const [readCount] = await Message.update(
            { read_at: new Date() },
            {
              where: {
                receiver_id: userId,
                sender_id: coachId,
                read_at: null
              }
            }
          );

          if (readCount > 0 && io) {
            io.to(String(coachId)).emit('messages_read', { byUserId: userId });
            admins.forEach(a => {
              if (String(a.id) !== String(coachId)) {
                io.to(String(a.id)).emit('messages_read', { byUserId: userId });
              }
            });
          }
        }
      } catch (errRead) {
        console.error('Error auto-marcando mensajes como leídos en sendMessage:', errRead);
      }
    }

    // --- LOGICA DEL BOT RESPONDEDOR ---
    console.log('[BOT] Checking bot reply for userId:', userId, 'content:', content.trim().substring(0, 50));
    let populatedBotMessage = null;

    const lowerContent = content.trim().toLowerCase();
    const isRequestInfoMessage =
      Boolean(requestor.role === 'user' && !requestor.trainer_id) &&
      (
        lowerContent.includes('sin compromiso') ||
        (lowerContent.includes('asesor') && lowerContent.includes('informaci')) ||
        requestor.role === 'user'
      );

    if (isRequestInfoMessage) {
      // Asegurar que no se envíe spam si ya recibió una respuesta del bot en las últimas 24 horas
      const recentBotReply = await Message.count({
        where: {
          receiver_id: userId,
          attachment_type: 'bot_reply',
          created_at: { [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000) }
        }
      });
      console.log('[BOT] recentBotReply:', recentBotReply);
      
      if (recentBotReply === 0) {
        const botContent = "Hola, tus mensajes son totalmente privados. Recibirás respuesta de tu entrenador en un máximo de 2 horas por lo general. Se te avisará por correo o [notificaciones push] cuando esto suceda.";
        const botMessage = await Message.create({
          sender_id: effectiveReceiverId,
          receiver_id: userId,
          content: botContent,
          attachment_type: 'bot_reply'
        });
        console.log('[BOT] Bot message created with id:', botMessage.id);

        populatedBotMessage = await Message.findByPk(botMessage.id, {
          include: [
            { model: User, as: 'Sender', attributes: ['id', 'name', 'username', 'profile_image_url', 'role'] }
          ]
        });

        if (io) {
          io.to(userId.toString()).emit('chat_message', populatedBotMessage);
          admins.forEach(admin => {
            if (admin.id.toString() !== userId.toString()) {
              io.to(admin.id.toString()).emit('chat_message', populatedBotMessage);
            }
          });
        }

        notifyUserIfNeeded(effectiveReceiverId, userId, "Hola, tus mensajes son totalmente privados. Recibirás respuesta...", { sendEmail: false });
      }
    }

    const jsonResponse = populatedMessage.toJSON ? populatedMessage.toJSON() : { ...populatedMessage };
    if (populatedBotMessage) {
      jsonResponse.botReply = populatedBotMessage.toJSON ? populatedBotMessage.toJSON() : populatedBotMessage;
    }
    if (assignedTrainerPayload) {
      jsonResponse.assignedTrainer = assignedTrainerPayload;
    }

    res.status(201).json(jsonResponse);
  } catch (error) {
    console.error('Error al enviar mensaje:', error);
    next(error);
  }
};

export const editMessage = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { messageId } = req.params;
    const { content } = req.body;

    const requestor = await User.findByPk(userId);
    if (!requestor || (requestor.role !== 'admin' && requestor.role !== 'trainer')) {
      return res.status(403).json({ message: 'No tienes permiso para editar mensajes.' });
    }

    const message = await Message.findByPk(messageId, {
      include: [
        { model: User, as: 'Sender', attributes: ['id', 'username', 'profile_image_url'] }
      ]
    });

    if (!message) return res.status(404).json({ message: 'Mensaje no encontrado.' });

    const cleanContent = sanitizePlainText(content);
    if (!cleanContent) {
      return res.status(400).json({ message: 'El contenido del mensaje no puede estar vacío.' });
    }
    message.content = cleanContent;
    await message.save();

    if (io) {
      io.to(message.sender_id.toString()).emit('message_edited', message);
      io.to(message.receiver_id.toString()).emit('message_edited', message);
      const admins = await User.findAll({ where: { role: 'admin' }, attributes: ['id'] });
      admins.forEach(admin => {
        io.to(admin.id.toString()).emit('message_edited', message);
      });
    }

    res.status(200).json(message);
  } catch (error) {
    console.error('Error al editar mensaje:', error);
    next(error);
  }
};

export const getTrainerClientsChats = async (req, res, next) => {
  try {
    const { userId } = req.user;

    const requestor = await User.findByPk(userId);
    const isAdmin = requestor && requestor.role === 'admin';

    let clients = [];

    if (isAdmin) {
      const trainersAndAdmins = await User.findAll({
        where: { role: { [Op.in]: ['admin', 'trainer'] } },
        attributes: ['id']
      });
      const trainerAdminIds = trainersAndAdmins.map(u => u.id);

      const messages = await Message.findAll({
        where: {
          [Op.or]: [
            { sender_id: { [Op.in]: trainerAdminIds } },
            { receiver_id: { [Op.in]: trainerAdminIds } }
          ]
        },
        attributes: ['sender_id', 'receiver_id']
      });

      const prospectIds = new Set();
      messages.forEach(m => {
        if (!trainerAdminIds.includes(m.sender_id)) prospectIds.add(m.sender_id);
        if (!trainerAdminIds.includes(m.receiver_id)) prospectIds.add(m.receiver_id);
      });

      clients = await User.findAll({
        where: {
          [Op.or]: [
            { trainer_id: { [Op.not]: null } },
            { lead_trainer_id: { [Op.not]: null } },
            { id: Array.from(prospectIds) }
          ],
          id: { [Op.ne]: userId },
          role: { [Op.not]: 'admin' }
        },
        attributes: ['id', 'username', 'name', 'profile_image_url', 'role', 'trainer_id', 'lead_trainer_id', 'assignment_source', 'lastSeen']
      });
    } else {
      // 1. Obtener todos los IDs de usuarios con los que hay mensajes directos
      const messages = await Message.findAll({
        where: {
          [Op.or]: [
            { sender_id: userId },
            { receiver_id: userId }
          ]
        },
        attributes: ['sender_id', 'receiver_id']
      });

      const prospectIds = new Set();
      messages.forEach(m => {
        if (String(m.sender_id) !== String(userId)) prospectIds.add(String(m.sender_id));
        if (String(m.receiver_id) !== String(userId)) prospectIds.add(String(m.receiver_id));
      });

      // 2. Clientes asignados (trainees), consultas asignadas (lead_trainer_id) y mensajes propios no pertenecientes a otro coach
      const rawClients = await User.findAll({
        where: {
          [Op.or]: [
            { trainer_id: userId, role: 'trainee' },
            { lead_trainer_id: userId, role: 'user' },
            { id: Array.from(prospectIds) }
          ]
        },
        attributes: ['id', 'username', 'name', 'profile_image_url', 'role', 'trainer_id', 'lead_trainer_id', 'assignment_source', 'lastSeen']
      });

      clients = rawClients.filter(c => {
        if (c.trainer_id && String(c.trainer_id) !== String(userId)) return false;
        if (!c.trainer_id && c.lead_trainer_id && String(c.lead_trainer_id) !== String(userId)) return false;
        return true;
      });
    }

    // Load trainers to attach trainer metadata (incluye lead_trainer_id para consultas repartidas)
    const trainerIds = [...new Set(clients.map(c => c.trainer_id || c.lead_trainer_id).filter(Boolean))];
    const trainers = await User.findAll({
      where: { id: trainerIds },
      attributes: ['id', 'name', 'username', 'role']
    });
    const trainerMap = {};
    trainers.forEach(t => { trainerMap[t.id] = t; });

    // 2. Para cada cliente, obtener el último mensaje y el conteo de no leídos
    const trainersAndAdmins = await User.findAll({
      where: { role: { [Op.in]: ['admin', 'trainer'] } },
      attributes: ['id']
    });
    const trainerAdminIds = trainersAndAdmins.map(u => u.id);

    const clientsWithChatData = await Promise.all(clients.map(async (client) => {
      let lastMessage;
      let unreadCount;

      const isUnassignedProspect = client.role === 'user' && !client.trainer_id && !client.lead_trainer_id;

      if (isAdmin || isUnassignedProspect) {
        lastMessage = await Message.findOne({
          where: {
            [Op.or]: [
              { sender_id: client.id, receiver_id: { [Op.in]: trainerAdminIds } },
              { sender_id: { [Op.in]: trainerAdminIds }, receiver_id: client.id }
            ]
          },
          order: [['created_at', 'DESC'], ['id', 'DESC']]
        });

        // Si el último mensaje es del prospecto y no ha recibido respuesta del bot o entrenador, auto-crear la bienvenida
        if (lastMessage && lastMessage.sender_id === client.id && client.role === 'user' && !lastMessage.is_closed) {
          const hasReplyAfter = await Message.count({
            where: {
              receiver_id: client.id,
              created_at: { [Op.gt]: lastMessage.created_at },
              [Op.or]: [
                { attachment_type: 'bot_reply' },
                { sender_id: { [Op.in]: trainerAdminIds } }
              ]
            }
          });
          if (hasReplyAfter === 0) {
            const replySenderId = client.lead_trainer_id || (trainerAdminIds.includes(lastMessage.receiver_id)
              ? lastMessage.receiver_id
              : (trainerAdminIds[0] || userId));
            console.log('[BOT] Auto-generating missing welcome reply in getTrainerClientsChats for client:', client.id);
            const botContent = "Hola, tus mensajes son totalmente privados. Recibirás respuesta de tu entrenador en un máximo de 2 horas por lo general. Se te avisará por correo o [notificaciones push] cuando esto suceda.";
            lastMessage = await Message.create({
              sender_id: replySenderId,
              receiver_id: client.id,
              content: botContent,
              attachment_type: 'bot_reply',
              created_at: new Date(new Date(lastMessage.created_at).getTime() + 1000)
            });
          }
        }

        unreadCount = await Message.count({
          where: {
            sender_id: client.id,
            receiver_id: isAdmin ? { [Op.in]: trainerAdminIds } : userId,
            read_at: null
          }
        });
      } else {
        lastMessage = await Message.findOne({
          where: {
            [Op.or]: [
              { sender_id: client.id, receiver_id: userId },
              { sender_id: userId, receiver_id: client.id }
            ]
          },
          order: [['created_at', 'DESC'], ['id', 'DESC']]
        });

        unreadCount = await Message.count({
          where: {
            sender_id: client.id,
            receiver_id: userId,
            read_at: null
          }
        });
      }

      let botReminders = [];
      if (isAdmin || isUnassignedProspect) {
        botReminders = await Message.findAll({
          where: {
            [Op.or]: [
              { sender_id: client.id, receiver_id: { [Op.in]: trainerAdminIds } },
              { sender_id: { [Op.in]: trainerAdminIds }, receiver_id: client.id }
            ],
            bot_reminder_level: { [Op.gt]: 0 }
          }
        });
      } else {
        botReminders = await Message.findAll({
          where: {
            [Op.or]: [
              { sender_id: client.id, receiver_id: userId },
              { sender_id: userId, receiver_id: client.id }
            ],
            bot_reminder_level: { [Op.gt]: 0 }
          }
        });
      }
      const coachId = client.trainer_id || client.lead_trainer_id || null;
      const assignedTrainer = coachId ? trainerMap[coachId] : null;
      return {
        ...client.toJSON(),
        coach_id: coachId,
        trainer_name: assignedTrainer ? (assignedTrainer.name || assignedTrainer.username) : null,
        trainer_username: assignedTrainer ? assignedTrainer.username : null,
        trainer_role: assignedTrainer ? assignedTrainer.role : null,
        lastMessage: lastMessage ? lastMessage.toJSON() : null,
        botReminders: botReminders.map(m => m.toJSON()),
        unreadCount
      };
    }));

    // Ordenar por mensajes no leídos primero, luego por la fecha del último mensaje
    clientsWithChatData.sort((a, b) => {
      if (b.unreadCount !== a.unreadCount) {
        return b.unreadCount - a.unreadCount;
      }
      const timeA = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
      const timeB = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
      return timeB - timeA;
    });

    res.status(200).json(clientsWithChatData);
  } catch (error) {
    console.error('Error al obtener clientes y chats del entrenador:', error);
    next(error);
  }
};

export const markMessagesAsRead = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { otherUserId } = req.params;

    const [requestor, targetUser] = await Promise.all([
      User.findByPk(userId, { attributes: ['id', 'role', 'trainer_id', 'lead_trainer_id'] }),
      otherUserId && otherUserId !== 'null' && otherUserId !== 'auto'
        ? User.findByPk(otherUserId, { attributes: ['id', 'role', 'trainer_id', 'lead_trainer_id'] })
        : Promise.resolve(null),
    ]);
    const isAdmin = requestor && requestor.role === 'admin';
    const isTrainer = requestor && requestor.role === 'trainer';

    if (!isAdmin && !isTrainer && (otherUserId === 'null' || otherUserId === 'auto' || !otherUserId)) {
      if (!requestor?.trainer_id && !requestor?.lead_trainer_id) {
        return res.status(200).json({ message: 'Sin mensajes asignados todavía', affectedRows: 0 });
      }
    }

    const trainersAndAdmins = await User.findAll({
      where: { role: { [Op.in]: ['admin', 'trainer'] } },
      attributes: ['id', 'role']
    });
    const trainerAdminIds = trainersAndAdmins.map(u => u.id);
    const adminIds = trainersAndAdmins.filter(u => u.role === 'admin').map(u => u.id);

    let whereCondition;
    let socketTargets = [];

    if (isAdmin) {
      whereCondition = {
        sender_id: otherUserId,
        receiver_id: { [Op.in]: trainerAdminIds },
        read_at: null
      };
      socketTargets = [otherUserId, ...trainerAdminIds];
    } else if (isTrainer) {
      if (targetUser && targetUser.role === 'user' && !targetUser.trainer_id && !targetUser.lead_trainer_id) {
        whereCondition = {
          sender_id: otherUserId,
          receiver_id: { [Op.in]: trainerAdminIds },
          read_at: null
        };
        socketTargets = [otherUserId, ...trainerAdminIds];
      } else {
        whereCondition = {
          sender_id: otherUserId,
          receiver_id: userId,
          read_at: null
        };
        socketTargets = [otherUserId, ...adminIds];
      }
    } else if (requestor && (requestor.trainer_id || requestor.lead_trainer_id)) {
      const coachId = requestor.trainer_id || requestor.lead_trainer_id;
      whereCondition = {
        sender_id: coachId,
        receiver_id: userId,
        read_at: null
      };
      socketTargets = [coachId, ...adminIds];
    } else {
      if (trainerAdminIds.includes(parseInt(otherUserId, 10))) {
        whereCondition = {
          sender_id: { [Op.in]: trainerAdminIds },
          receiver_id: userId,
          read_at: null
        };
        socketTargets = [otherUserId, ...trainerAdminIds];
      } else {
        whereCondition = {
          sender_id: otherUserId,
          receiver_id: userId,
          read_at: null
        };
        socketTargets = [otherUserId, ...adminIds];
      }
    }

    const [affectedRows] = await Message.update(
      { read_at: new Date() },
      { where: whereCondition }
    );
    console.log(`markMessagesAsRead: sender=${otherUserId}, receiver=${userId}, affectedRows=${affectedRows}`);

    if (io) {
      const uniqueTargets = [...new Set(socketTargets.map(id => String(id)))];
      uniqueTargets.forEach(targetId => {
        if (targetId !== String(userId)) {
          io.to(targetId).emit('messages_read', { byUserId: userId });
        }
      });
    }

    res.status(200).json({ message: 'Mensajes marcados como leídos', affectedRows });
  } catch (error) {
    console.error('Error al marcar mensajes como leídos:', error);
    next(error);
  }
};

export const uploadAttachment = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { receiverId: rawReceiverId } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ message: 'Faltan datos para subir el archivo.' });
    }

    const sender = await User.findByPk(userId);
    if (!sender) {
      return res.status(404).json({ message: 'Usuario remitente no encontrado.' });
    }

    let receiverId = rawReceiverId;
    if (sender.role !== 'trainer' && sender.role !== 'admin') {
      const existingCoachId = sender.trainer_id || sender.lead_trainer_id;
      if (existingCoachId) {
        receiverId = existingCoachId;
      } else {
        const assigned = await assignAutoLeadToUser(userId);
        if (assigned?.trainer?.id) {
          receiverId = assigned.trainer.id;
        }
      }
    }

    if (!receiverId || receiverId === 'null' || receiverId === 'auto') {
      return res.status(400).json({ message: 'No hay destinatario disponible para el vídeo.' });
    }

    const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `${sender.username}_${dateStr}.mp4`;

    let uploadResult;
    try {
      uploadResult = await uploadVideoToCloudinary(file.buffer, fileName, file.mimetype, sender.username);
      
      // Log successful upload
      await UploadLog.create({
        uploader_id: userId,
        file_name: fileName,
        file_type: file.mimetype,
        status: 'success',
        cloudinary_url: uploadResult.webViewLink
      });
      emitToAdmins('admin_uploads_updated', { uploaderId: userId, status: 'success' });

    } catch (uploadError) {
      // Log failed upload
      await UploadLog.create({
        uploader_id: userId,
        file_name: fileName,
        file_type: file.mimetype,
        status: 'error',
        error_message: uploadError.message || String(uploadError)
      });
      emitToAdmins('admin_uploads_updated', { uploaderId: userId, status: 'error' });
      console.error('Error uploading to Cloudinary:', uploadError);
      return res.status(500).json({ message: 'Error al subir el archivo a Cloudinary.' });
    }

    const newMessage = await Message.create({
      sender_id: userId,
      receiver_id: receiverId,
      content: '🎥 Vídeo enviado',
      attachment_url: uploadResult.webViewLink,
      attachment_type: file.mimetype,
    });

    const populatedMessage = await Message.findByPk(newMessage.id, {
      include: [
        { model: User, as: 'Sender', attributes: ['id', 'name', 'username', 'profile_image_url', 'role'] }
      ]
    });

    const admins = await User.findAll({ where: { role: 'admin' }, attributes: ['id'] });

    if (io) {
      io.to(receiverId.toString()).emit('chat_message', populatedMessage);
      admins.forEach(admin => {
        if (admin.id.toString() !== receiverId.toString() && admin.id.toString() !== userId.toString()) {
          io.to(admin.id.toString()).emit('chat_message', populatedMessage);
        }
      });
    }

    notifyUserIfNeeded(userId, receiverId, '🎥 Vídeo enviado');

    res.status(201).json(populatedMessage);
  } catch (error) {
    console.error('Error al subir adjunto de chat:', error);
    next(error);
  }
};

export const getUnreadCount = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const requestor = await models.User.findByPk(userId);
    if (!requestor) return res.status(404).json({ message: 'Usuario no encontrado' });

    let unreadCount = 0;

    if (requestor.role === 'admin') {
      const trainersAndAdmins = await models.User.findAll({
        where: { role: { [Op.in]: ['admin', 'trainer'] } },
        attributes: ['id']
      });
      const trainerAdminIds = trainersAndAdmins.map(u => u.id);

      unreadCount = await models.Message.count({
        where: {
          receiver_id: { [Op.in]: trainerAdminIds },
          read_at: null
        }
      });
    } else {
      unreadCount = await models.Message.count({
        where: {
          receiver_id: userId,
          read_at: null
        }
      });
    }

    res.status(200).json({ unreadCount });
  } catch (error) {
    console.error('Error al obtener contador de mensajes no leídos:', error);
    next(error);
  }
};


export const resendBotReminder = async (req, res) => {
  try {
    const { prospectId, level } = req.params;
    const parsedLevel = Number(level);
    if (![1, 2, 3].includes(parsedLevel)) return res.status(400).json({ error: 'Nivel inválido' });
    const models = (await import('../models/index.js')).default;
    const { User } = models;
    const prospect = await User.findByPk(prospectId);
    if (!prospect) return res.status(404).json({ error: 'Cliente no encontrado' });
    const lastMsg = await models.Message.findOne({
      where: { receiver_id: prospect.id, bot_reminder_level: parsedLevel, is_closed: { [Op.not]: true } },
      order: [['created_at', 'DESC']]
    });
    if (prospect.role !== 'user' || !lastMsg) return res.status(409).json({ error: 'No hay un aviso de seguimiento abierto para reenviar.' });

    let title = '';
    let text = '';
    if (parsedLevel === 1) {
      title = '¿Continuamos con tu cambio?';
      text = 'Hola, he visto que dejaste el chat abierto. Si tienes cualquier duda sobre la asesoría o quieres empezar, escríbeme por aquí y nos ponemos a ello!';
    } else if (parsedLevel === 2) {
      title = 'Aún estás a tiempo de empezar 🔥';
      text = 'Solo te escribo para recordarte que sigo por aquí si necesitas ayuda para dar el primer paso. Si no estás interesado, no te preocupes.';
    } else if (parsedLevel === 3) {
      title = 'Último aviso antes de cerrar el chat ❌';
      text = 'Si no recibo respuesta en 1 día, cerraré esta conversación para mantener el buzón limpio. Siempre podrás volver a solicitar asesoría más adelante.';
    } else {
      return res.status(400).json({ error: 'Nivel inválido' });
    }

    const type = req.query.type || 'all';
    const status = { push: 'skipped', notification: 'skipped', email: 'skipped' };

    if (type === 'push' || type === 'all') {
      try {
        const { createNotification } = await import('../services/notificationService.js');
        const delivery = await createNotification(prospect.id, {
          type: 'chat_message',
          title: title,
          message: text,
          data: { url: '/asesoria', reminderLevel: parsedLevel },
          pushPurpose: 'coaching'
        });
        status.notification = delivery.inAppSaved ? 'ok' : 'error';
        status.push = delivery.pushStatus === 'success' ? 'ok' : delivery.pushStatus;
      } catch (e) {
        console.error('Error push/notif:', e);
        status.push = 'error';
        status.notification = 'error';
      }
    }

    if (type === 'email' || type === 'all') {
      try {
        const { sendBotReminderEmail } = await import('../services/emailService.js');
        const delivery = await sendBotReminderEmail(prospect.email, prospect.name || prospect.username, parsedLevel);
        status.email = delivery?.skipped ? 'skipped' : 'ok';
      } catch (e) {
        console.error('Error email:', e);
        status.email = 'error';
      }
    }

    if (type === 'push' || type === 'all') lastMsg.bot_push_status = status.push === 'ok' ? 'manual_ok' : status.push;
    if (type === 'email' || type === 'all') lastMsg.bot_email_status = status.email === 'ok' ? 'manual_ok' : status.email;
    await lastMsg.save();

    res.json({ message: 'Recordatorio reenviado', status });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno' });
  }
};

export const sendManualBotReminder = async (req, res) => {
  try {
    const { prospectId, level } = req.params;
    const trainerId = req.user.userId;
    const parsedLevel = Number(level);
    if (![1, 2, 3].includes(parsedLevel)) return res.status(400).json({ error: 'Nivel inválido' });

    const { User, Message, Sequelize } = models;
    const prospect = await User.findByPk(prospectId);
    if (!prospect) return res.status(404).json({ error: 'Cliente no encontrado' });

    // PREVENCIÓN DE DUPLICADOS (Evita doble click en UI o envíos simultáneos en hilo unificado)
    const Op = Sequelize.Op;
    const trainersAndAdmins = await User.findAll({
      where: { role: { [Op.in]: ['admin', 'trainer'] } },
      attributes: ['id']
    });
    const trainerAdminIds = trainersAndAdmins.map(u => u.id);
    const staffIds = trainerAdminIds.length > 0 ? trainerAdminIds : [trainerId];

    const threadWhere = {
      [Op.or]: [
        { sender_id: prospect.id, receiver_id: { [Op.in]: staffIds } },
        { sender_id: { [Op.in]: staffIds }, receiver_id: prospect.id }
      ]
    };

    const lastMsg = await Message.findOne({
      where: threadWhere,
      order: [['created_at', 'DESC'], ['id', 'DESC']]
    });

    if (prospect.role !== 'user' || !lastMsg || lastMsg.is_closed) {
      return res.status(409).json({ error: 'No hay una consulta de asesoría abierta.' });
    }

    const lastNonBotMsg = await Message.findOne({
      where: {
        [Op.and]: [threadWhere],
        is_closed: { [Op.not]: true },
        [Op.or]: [
          { attachment_type: null },
          { attachment_type: { [Op.ne]: 'bot_reply' } }
        ],
        bot_reminder_level: { [Op.or]: [null, 0] }
      },
      order: [['created_at', 'DESC'], ['id', 'DESC']]
    });

    const existingCycleLevel = await Message.findOne({
      where: {
        ...threadWhere,
        is_closed: { [Op.not]: true },
        bot_reminder_level: { [Op.gte]: parsedLevel },
        ...(lastNonBotMsg ? { created_at: { [Op.gte]: lastNonBotMsg.created_at } } : {})
      }
    });

    if ((lastMsg && (lastMsg.bot_reminder_level || 0) >= parsedLevel) || existingCycleLevel) {
      return res.status(400).json({ error: 'Ya se envió este aviso en este ciclo (posible doble click detectado).' });
    }

    let title = '';
    let text = '';
    if (parsedLevel === 1) {
      title = '¿Continuamos con tu cambio?';
      text = 'Hola, he visto que dejaste el chat abierto. Si tienes cualquier duda sobre la asesoría o quieres empezar, escríbeme por aquí y nos ponemos a ello!';
    } else if (parsedLevel === 2) {
      title = 'Aún estás a tiempo de empezar 🔥';
      text = 'Solo te escribo para recordarte que sigo por aquí si necesitas ayuda para dar el primer paso. Si no estás interesado, no te preocupes.';
    } else if (parsedLevel === 3) {
      title = 'Último aviso antes de cerrar el chat ❌';
      text = 'Si no recibo respuesta en 1 día, cerraré esta conversación para mantener el buzón limpio. Siempre podrás volver a solicitar asesoría más adelante.';
    } else {
      return res.status(400).json({ error: 'Nivel invlido' });
    }

    const newMessage = await Message.create({
      sender_id: trainerId,
      receiver_id: prospect.id,
      content: text,
      bot_reminder_level: parsedLevel,
      attachment_type: 'bot_reply',
      created_at: new Date()
    });

    const status = { push: 'error', notification: 'error', email: 'error' };

    try {
      // In-app notification and push
      const delivery = await createNotification(prospect.id, {
        type: 'chat_message',
        title: title,
        message: text,
        data: { url: '/asesoria', reminderLevel: parsedLevel },
        pushPurpose: 'coaching'
      });
      status.notification = delivery.inAppSaved ? 'ok' : 'error';
      status.push = delivery.pushStatus === 'success' ? 'ok' : delivery.pushStatus;
    } catch (e) {
      console.error('Error push/notif:', e);
    }

    try {
      const { sendBotReminderEmail } = await import('../services/emailService.js');
      const delivery = await sendBotReminderEmail(prospect.email, prospect.name || prospect.username, parsedLevel);
      status.email = delivery?.skipped ? 'skipped' : 'ok';
    } catch (e) {
      console.error('Error email:', e);
    }

    newMessage.bot_push_status = status.push === 'ok' ? 'manual_ok' : status.push;
    newMessage.bot_email_status = status.email === 'ok' ? 'manual_ok' : status.email;
    await newMessage.save();

    if (io) {
      io.to(prospect.id.toString()).emit('chat_message', { type: 'refresh' });
      io.to(trainerId.toString()).emit('chat_message', { type: 'refresh' });
    }

    res.json({ message: 'Recordatorio enviado', status, newMessage });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
};


export const runRetroactiveBotReplies = async () => {
  try {
    const requestMessages = await Message.findAll({
      where: {
        content: { [Op.like]: '%sin compromiso%' }
      }
    });

    console.log('[BOT-RETRO] Found', requestMessages.length, 'messages with "sin compromiso"');

    let sentCount = 0;
    for (const msg of requestMessages) {
      const senderId = msg.sender_id;
      const receiverId = msg.receiver_id;

      const hasBotReply = await Message.count({
        where: {
          receiver_id: senderId,
          attachment_type: 'bot_reply'
        }
      });

      if (hasBotReply === 0) {
        const botContent = "Hola, tus mensajes son totalmente privados. Recibirás respuesta de tu entrenador en un máximo de 2 horas por lo general. Se te avisará por correo o [notificaciones push] cuando esto suceda.";
        
        const createdBot = await Message.create({
          sender_id: receiverId,
          receiver_id: senderId,
          content: botContent,
          attachment_type: 'bot_reply',
          created_at: new Date(new Date(msg.created_at).getTime() + 1000)
        });

        const populatedBotMessage = await Message.findByPk(createdBot.id, {
          include: [
            { model: User, as: 'Sender', attributes: ['id', 'username', 'profile_image_url'] }
          ]
        });

        await notifyUserIfNeeded(receiverId, senderId, "Hola, tus mensajes son totalmente privados. Recibirás respuesta...", { sendEmail: false });
        
        if (io) {
          io.to(senderId.toString()).emit('chat_message', populatedBotMessage);
          io.to(senderId.toString()).emit('chat_message', { type: 'refresh' });
        }
        sentCount++;
        console.log('[BOT-RETRO] Sent bot reply to user', senderId);
      }
    }
    console.log('[BOT-RETRO] Completed. Sent', sentCount, 'retroactive bot replies.');
  } catch (error) {
    console.error('[BOT-RETRO] Error running retroactive bot replies:', error);
  }
};

const chatController = {
  getTrainerInfo,
  getChatHistory,
  sendMessage,
  getTrainerClientsChats,
  markMessagesAsRead,
  uploadAttachment,
  getUnreadCount,
  editMessage,
  runRetroactiveBotReplies,
sendManualBotReminder,
  resendBotReminder
};

export default chatController;








