/* backend/controllers/socialController.js */
import models from '../models/index.js';
import { Op } from 'sequelize';
import { createNotification } from '../services/notificationService.js';
import jwt from 'jsonwebtoken';
import { sanitizePlainText } from '../utils/sanitizer.js';

const { 
    User, Friendship, WorkoutLog, Routine, RoutineExercise, ExerciseList, 
    WorkoutLike, WorkoutComment, WorkoutLogDetail, WorkoutLogSet 
} = models;

const hasChristmasBadge = (rawBadges) => {
    try {
        const list = typeof rawBadges === 'string' ? JSON.parse(rawBadges) : rawBadges;
        return Array.isArray(list) && list.includes('theme_christmas_2026');
    } catch {
        return false;
    }
};

const publicUserData = (user) => {
    if (!user) return user;
    const data = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
    if (data.unlocked_badges !== undefined) {
        data.christmas_unlocked = hasChristmasBadge(data.unlocked_badges);
        delete data.unlocked_badges;
    }
    if (data.role === 'admin' || data.role === 'trainer') {
        data.role = 'user';
        data.trainer_id = null;
        delete data.isAdmin;
        delete data.is_admin;
        delete data.isTrainer;
    }
    return data;
};

export const searchUsers = async (req, res) => {
    try {
        const { query } = req.query;
        if (!query || query.length < 3) return res.json([]);

        const cleanQuery = query.replace(/\s+/g, '');

        const searchConditions = [
            { username: { [Op.like]: `%${query}%` } }
        ];

        if (cleanQuery !== query && cleanQuery.length >= 3) {
            searchConditions.push({ username: { [Op.like]: `%${cleanQuery}%` } });
        }

        const users = await User.findAll({
            where: {
                [Op.and]: [
                    { id: { [Op.ne]: req.user.userId } },
                    { [Op.or]: searchConditions },
                    { is_public_profile: true } 
                ]
            },
            attributes: ['id', 'username', 'profile_image_url', 'level', 'xp', 'show_level_xp', 'role', 'trainer_id', 'unlocked_badges'],
            limit: 20 
        });

        const results = users.map(user => ({
            id: user.id,
            username: user.username,
            profile_image_url: user.profile_image_url,
            level: user.show_level_xp ? user.level : null,
            xp: user.show_level_xp ? user.xp : null,
            role: user.role === 'admin' || user.role === 'trainer' ? 'user' : user.role,
            trainer_id: user.role === 'admin' || user.role === 'trainer' ? null : user.trainer_id,
            christmas_unlocked: hasChristmasBadge(user.unlocked_badges)
        }));

        res.json(results);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const sendFriendRequest = async (req, res) => {
    try {
        const { targetUserId } = req.body;
        const requesterId = req.user.userId;

        if (requesterId == targetUserId) return res.status(400).json({ error: 'No puedes añadirte a ti mismo' });

        const existing = await Friendship.findOne({
            where: {
                [Op.or]: [
                    { requester_id: requesterId, addressee_id: targetUserId },
                    { requester_id: targetUserId, addressee_id: requesterId }
                ]
            }
        });

        if (existing) {
            if (existing.status === 'accepted') return res.status(400).json({ error: 'Ya sois amigos' });
            return res.status(400).json({ error: 'Solicitud ya pendiente' });
        }

        await Friendship.create({
            requester_id: requesterId,
            addressee_id: targetUserId,
            status: 'pending'
        });

        const requester = await User.findByPk(requesterId, { attributes: ['username'] });
        if (requester) {
            await createNotification(targetUserId, {
                type: 'info',
                title: 'Solicitud de amistad',
                message: `${requester.username} quiere ser tu amigo.`,
                data: {
                    type: 'friend_request',
                    senderId: requesterId,
                    url: `/social?tab=requests&highlight=${requesterId}`
                }
            });
        }

        const io = req.app.get('io');
        if (io) {
            io.to(targetUserId.toString()).emit('new_friend_request');
        }

        res.json({ success: true, message: 'Solicitud enviada' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const getFriendRequests = async (req, res) => {
    try {
        const userId = req.user.userId;

        const received = await Friendship.findAll({
            where: {
                addressee_id: userId,
                status: 'pending'
            },
            include: [{
                model: User,
                as: 'Requester',
                attributes: ['id', 'username', 'profile_image_url', 'level', 'xp', 'show_level_xp', 'role', 'trainer_id', 'unlocked_badges']
            }]
        });

        const sent = await Friendship.findAll({
            where: {
                requester_id: userId,
                status: 'pending'
            },
            include: [{
                model: User,
                as: 'Addressee',
                attributes: ['id', 'username', 'profile_image_url', 'level', 'xp', 'show_level_xp', 'role', 'trainer_id', 'unlocked_badges']
            }]
        });

        const sanitizeUser = (user) => ({
            id: user.id,
            username: user.username,
            profile_image_url: user.profile_image_url,
            level: user.show_level_xp ? user.level : null,
            xp: user.show_level_xp ? user.xp : null,
            role: user.role === 'admin' || user.role === 'trainer' ? 'user' : user.role,
            trainer_id: user.role === 'admin' || user.role === 'trainer' ? null : user.trainer_id,
            christmas_unlocked: hasChristmasBadge(user.unlocked_badges)
        });

        const formattedReceived = received.map(req => ({
            id: req.id,
            status: req.status,
            createdAt: req.createdAt,
            Requester: sanitizeUser(req.Requester),
            requester_id: req.requester_id,
            addressee_id: req.addressee_id
        }));

        const formattedSent = sent.map(req => ({
            id: req.id,
            status: req.status,
            createdAt: req.createdAt,
            Addressee: sanitizeUser(req.Addressee),
            requester_id: req.requester_id,
            addressee_id: req.addressee_id
        }));

        res.json({
            received: formattedReceived,
            sent: formattedSent
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const respondFriendRequest = async (req, res) => {
    try {
        const { requestId, action } = req.body; 
        const friendship = await Friendship.findOne({
            where: { id: requestId, addressee_id: req.user.userId, status: 'pending' }
        });

        if (!friendship) return res.status(404).json({ error: 'Solicitud no encontrada' });

        if (action === 'accept') {
            friendship.status = 'accepted';
            await friendship.save();

            const acceptor = await User.findByPk(req.user.userId, { attributes: ['username'] });
            if (acceptor) {
                await createNotification(friendship.requester_id, {
                    type: 'success',
                    title: 'Solicitud aceptada',
                    message: `${acceptor.username} aceptó tu solicitud de amistad.`,
                    data: {
                        type: 'friend_request_accepted',
                        userId: req.user.userId,
                        url: `/social?tab=friends&highlight=${req.user.userId}`
                    }
                });
            }

            const io = req.app.get('io');
            if (io) {
                io.to(friendship.requester_id.toString()).emit('friend_request_accepted');
            }

            // Gamification Challenges for friends
            try {
                const { trackChallenge } = await import('../services/challengeService.js');
                const checkFriendsChallenge = async (uId) => {
                    const count = await Friendship.count({
                        where: { status: 'accepted', [Op.or]: [{ requester_id: uId }, { addressee_id: uId }] }
                    });
                    await trackChallenge(uId, 'social_add_1_friend', 1);
                    await trackChallenge(uId, 'social_add_3_friends', 1);
                    await trackChallenge(uId, 'social_add_5_friends', 1);
                };
                await checkFriendsChallenge(req.user.userId);
                await checkFriendsChallenge(friendship.requester_id);
            } catch (err) {
                console.error("Error tracking friend challenges:", err);
            }



            res.json({ success: true, message: 'Amigo añadido' });
        } else {
            await friendship.destroy();
            res.json({ success: true, message: 'Solicitud eliminada' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const getFriends = async (req, res) => {
    try {
        const userId = req.user.userId;
        const friendships = await Friendship.findAll({
            where: {
                [Op.or]: [{ requester_id: userId }, { addressee_id: userId }],
                status: 'accepted'
            },
            include: [
                { model: User, as: 'Requester', attributes: ['id', 'username', 'profile_image_url', 'level', 'xp', 'show_level_xp', 'role', 'trainer_id', 'unlocked_badges'] },
                { model: User, as: 'Addressee', attributes: ['id', 'username', 'profile_image_url', 'level', 'xp', 'show_level_xp', 'role', 'trainer_id', 'unlocked_badges'] }
            ]
        });

        const friends = friendships.map(f => {
            const friend = f.requester_id === userId ? f.Addressee : f.Requester;
            return {
                id: friend.id,
                username: friend.username,
                profile_image_url: friend.profile_image_url,
                level: friend.show_level_xp ? friend.level : null,
                xp: friend.show_level_xp ? friend.xp : null,
                role: friend.role === 'admin' || friend.role === 'trainer' ? 'user' : friend.role,
                trainer_id: friend.role === 'admin' || friend.role === 'trainer' ? null : friend.trainer_id,
                christmas_unlocked: hasChristmasBadge(friend.unlocked_badges)
            };
        });

        res.json(friends);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const getPublicProfile = async (req, res) => {
    try {
        const { userId } = req.params;
        
        let viewerId = req.user ? (req.user.userId || req.user.id) : null;
        
        if (!viewerId && req.headers.authorization) {
            try {
                const token = req.headers.authorization.split(' ')[1];
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                viewerId = decoded.userId || decoded.id;
            } catch (e) {
            }
        }

        const user = await User.findByPk(userId, {
            include: [
                { 
                    model: Routine, 
                    as: 'Routines', 
                    required: false,
                    include: [
                        {
                            model: RoutineExercise,
                            as: 'RoutineExercises',
                            attributes: ['id', 'name', 'image_url_start', 'video_url', 'exercise_order'],
                            include: [
                                {
                                    model: ExerciseList,
                                    attributes: ['image_url_start', 'video_url', 'image_url_end', 'images']
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

        let isFriend = false;
        let isMe = false;

        if (viewerId) {
            isMe = String(userId) === String(viewerId);

            if (!isMe) {
                const friendship = await Friendship.findOne({
                    where: {
                        [Op.or]: [
                            { requester_id: viewerId, addressee_id: userId },
                            { requester_id: userId, addressee_id: viewerId }
                        ],
                        status: 'accepted'
                    }
                });
                isFriend = !!friendship;
            } else {
                isFriend = true; 
            }
        }

        if (!user.is_public_profile && !isFriend && !isMe) {
            return res.status(403).json({ error: 'Este perfil es privado' });
        }

        const visibleRoutines = (user.Routines || []).filter(routine => {
            if (isMe) return true;
            if (routine.visibility === 'public') return true;
            if (isFriend && routine.visibility === 'friends') return true;
            
            return false;
        }).map(r => ({
            id: r.id,
            name: r.name,
            description: r.description,
            image_url: r.image_url,
            folder: r.folder,
            visibility: r.visibility,
            downloads_count: r.downloads_count,
            exercises: (r.RoutineExercises || [])
                .sort((a, b) => (a.exercise_order || 0) - (b.exercise_order || 0))
                .map(ex => ({
                    name: ex.name,
                    image_url: ex.image_url_start || (ex.ExerciseList ? ex.ExerciseList.image_url_start : null),
                    image_url_end: ex.ExerciseList ? ex.ExerciseList.image_url_end : null,
                    images: ex.ExerciseList ? ex.ExerciseList.images : null,
                    video_url: ex.video_url || (ex.ExerciseList ? ex.ExerciseList.video_url : null)
                }))
        }));

        let parsedGym = null;
        if (user.gym_data) {
            try {
                parsedGym = typeof user.gym_data === 'string' ? JSON.parse(user.gym_data) : user.gym_data;
            } catch (e) {
                parsedGym = null;
            }
        }

        const isGymVisible = user.show_gym !== false;

        const data = {
            id: user.id,
            username: user.username,
            profile_image_url: user.profile_image_url,
            role: user.role === 'admin' || user.role === 'trainer' ? 'user' : user.role,
            trainer_id: user.role === 'admin' || user.role === 'trainer' ? null : user.trainer_id,
            is_friend: isFriend && !isMe, 
            is_me: isMe,
            bio: user.bio,
            createdAt: user.created_at,
            lastSeen: user.updated_at,
            show_level_xp: !!(user.show_level_xp || isMe), 
            show_badges: !!(user.show_badges || isMe),
            show_gym: isGymVisible,
            gym: (isGymVisible || isMe) ? parsedGym : null,     
            level: null,
            xp: null,
            streak: null,
            workoutsCount: 0,
            unlocked_badges: [],
            christmas_unlocked: hasChristmasBadge(user.unlocked_badges),
            routines: visibleRoutines
        };

        if (data.show_level_xp) {
            data.level = user.level;
            data.xp = user.xp;
            data.streak = user.streak || 0;

            data.workoutsCount = await WorkoutLog.count({
                where: { user_id: user.id }
            });
        }

        if (data.show_badges) {
            try {
                data.unlocked_badges = typeof user.unlocked_badges === 'string' 
                    ? JSON.parse(user.unlocked_badges) 
                    : (user.unlocked_badges || []);
            } catch (e) {
                data.unlocked_badges = [];
            }
        }

        res.json(data);
    } catch (error) {
        console.error("Error en getPublicProfile:", error);
        res.status(500).json({ error: 'Error al obtener perfil' });
    }
};

export const getLeaderboard = async (req, res) => {
    try {
        const rawType = String(req.query?.type || 'xp').toLowerCase();
        const type = ['xp', 'consistency', 'streak'].includes(rawType) ? rawType : 'xp';

        const maskStaff = (user) => {
            const pub = publicUserData(user);
            if (pub?.role === 'trainer' || pub?.role === 'admin') {
                pub.role = 'user';
                pub.trainer_id = null;
            }
            return pub;
        };

        if (type === 'consistency') {
            const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
            const [users, recentStats] = await Promise.all([
                User.findAll({
                    where: {
                        is_public_profile: true,
                        show_level_xp: true
                    },
                    attributes: ['id', 'username', 'profile_image_url', 'level', 'xp', 'streak', 'role', 'trainer_id', 'unlocked_badges'],
                    raw: true
                }),
                WorkoutLog.sequelize.query(
                    `SELECT user_id,
                            COUNT(DISTINCT DATE(workout_date)) AS activeDays30d,
                            COUNT(*) AS workouts30d
                     FROM workout_logs
                     WHERE workout_date >= :since
                     GROUP BY user_id`,
                    {
                        replacements: { since: thirtyDaysAgo },
                        type: WorkoutLog.sequelize.QueryTypes.SELECT
                    }
                ).catch(() => [])
            ]);

            const statsMap = new Map(
                (recentStats || []).map((row) => [
                    String(row.user_id),
                    {
                        activeDays30d: Number(row.activeDays30d) || 0,
                        workouts30d: Number(row.workouts30d) || 0
                    }
                ])
            );

            const ranked = users
                .map((u) => {
                    const s = statsMap.get(String(u.id)) || { activeDays30d: 0, workouts30d: 0 };
                    return {
                        ...maskStaff(u),
                        activeDays30d: s.activeDays30d,
                        workouts30d: s.workouts30d
                    };
                })
                .sort((a, b) =>
                    (b.activeDays30d - a.activeDays30d) ||
                    (b.workouts30d - a.workouts30d) ||
                    ((b.streak || 0) - (a.streak || 0)) ||
                    ((b.xp || 0) - (a.xp || 0))
                )
                .slice(0, 50);

            return res.json(ranked);
        }

        const order = type === 'streak'
            ? [['streak', 'DESC'], ['xp', 'DESC']]
            : [['xp', 'DESC']];

        const users = await User.findAll({
            where: {
                is_public_profile: true,
                show_level_xp: true
            },
            order,
            limit: 50,
            attributes: ['id', 'username', 'profile_image_url', 'level', 'xp', 'streak', 'role', 'trainer_id', 'unlocked_badges']
        });
        // En rankings, administradores y entrenadores se exponen con rol normal ('user')
        res.json(users.map(maskStaff));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const removeFriend = async (req, res) => {
    try {
        const { friendId } = req.body;
        const userId = req.user.userId;

        await Friendship.destroy({
            where: {
                [Op.or]: [
                    { requester_id: userId, addressee_id: friendId },
                    { requester_id: friendId, addressee_id: userId }
                ],
                status: 'accepted'
            }
        });

        const io = req.app.get('io');
        if (io) {
            io.to(friendId.toString()).emit('friend_removed', { userId });
        }

        res.json({ success: true, message: 'Amigo eliminado' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ==========================================
// OPTIMIZACIÓN: NUEVA FUNCIÓN DEL FEED (GLOBAL / MI GIMNASIO / AMIGOS)
// ==========================================

const parseGymDataSafe = (raw) => {
    if (!raw) return null;
    try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return parsed && typeof parsed === 'object' && (parsed.name || parsed.city) ? parsed : null;
    } catch {
        return null;
    }
};

const normalizeGymString = (str) =>
    String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const calculateGymDistanceMeters = (lat1, lon1, lat2, lon2) => {
    const aLat = parseFloat(lat1);
    const aLon = parseFloat(lon1);
    const bLat = parseFloat(lat2);
    const bLon = parseFloat(lon2);
    if (!Number.isFinite(aLat) || !Number.isFinite(aLon) || !Number.isFinite(bLat) || !Number.isFinite(bLon)) {
        return null;
    }
    const R = 6371e3;
    const p1 = (aLat * Math.PI) / 180;
    const p2 = (bLat * Math.PI) / 180;
    const dp = ((bLat - aLat) * Math.PI) / 180;
    const dl = ((bLon - aLon) * Math.PI) / 180;
    const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const classifyGymMatchType = (myGym, otherGym) => {
    if (!myGym || !otherGym) return null;

    if (myGym.id && otherGym.id && String(myGym.id) === String(otherGym.id)) {
        return 'same_gym';
    }

    const dist = calculateGymDistanceMeters(myGym.lat, myGym.lng, otherGym.lat, otherGym.lng);
    if (dist !== null && dist <= 320) {
        return 'same_gym';
    }

    const normMyName = normalizeGymString(myGym.name);
    const normOtherName = normalizeGymString(otherGym.name);
    const normMyCity = normalizeGymString(myGym.city);
    const normOtherCity = normalizeGymString(otherGym.city);

    if (normMyName && normOtherName && normMyName === normOtherName) {
        if (!normMyCity || !normOtherCity || normMyCity === normOtherCity || (dist !== null && dist <= 3000)) {
            return 'same_gym';
        }
    }

    if (
        normMyCity &&
        normOtherCity &&
        (normMyCity === normOtherCity ||
            (normMyCity.length >= 4 && normOtherCity.includes(normMyCity)) ||
            (normOtherCity.length >= 4 && normMyCity.includes(normOtherCity)))
    ) {
        return 'same_city';
    }

    if (dist !== null && dist <= 20000) {
        return 'same_city';
    }

    return null;
};

export const getFeed = async (req, res) => {
    try {
        const userId = req.user.userId;
        const requestedScope = String(req.query.scope || 'global').toLowerCase();
        const scope = ['global', 'gym', 'friends'].includes(requestedScope) ? requestedScope : 'global';
        const gymSubFilter = String(req.query.gymFilter || 'all').toLowerCase();
        const includeOlder = req.query.includeOlder === 'true' || req.query.all === 'true';

        // 1. Obtener relaciones de amistad (aceptadas y pendientes) y datos del propio usuario
        const [allFriendships, currentUser] = await Promise.all([
            Friendship.findAll({
                where: {
                    [Op.or]: [{ requester_id: userId }, { addressee_id: userId }]
                },
                attributes: ['requester_id', 'addressee_id', 'status']
            }),
            User.findByPk(userId, {
                attributes: ['id', 'username', 'gym_data', 'show_gym', 'is_public_profile']
            })
        ]);

        const friendIds = [];
        const pendingIdsSet = new Set();
        allFriendships.forEach(f => {
            const otherId = f.requester_id === userId ? f.addressee_id : f.requester_id;
            if (f.status === 'accepted') {
                friendIds.push(otherId);
            } else if (f.status === 'pending') {
                pendingIdsSet.add(otherId);
            }
        });
        const friendIdsSet = new Set(friendIds);
        const friendsAndSelfIds = Array.from(new Set([...friendIds, userId]));

        const myGym = parseGymDataSafe(currentUser?.gym_data);

        // 2. Resolver usuarios objetivo y metadatos de gimnasio según el filtro (scope)
        let targetUserIds = friendsAndSelfIds;
        let gymMeta = {
            hasGym: !!myGym,
            myGym: myGym
                ? {
                      id: myGym.id || null,
                      name: myGym.name || null,
                      city: myGym.city || null,
                      address: myGym.address || null,
                      image: myGym.image || null,
                      logo: myGym.logo || null,
                      brand: myGym.brand || null,
                      brandColor: myGym.brandColor || null,
                      isVerified: !!myGym.isVerified
                  }
                : null,
            sameGymCount: 0,
            sameCityCount: 0,
            gymMembers: []
        };

        const userGymMatchMap = new Map();

        if (myGym) {
            userGymMatchMap.set(userId, 'same_gym');
            const usersWithGym = await User.findAll({
                where: {
                    gym_data: { [Op.ne]: null }
                },
                attributes: [
                    'id',
                    'username',
                    'profile_image_url',
                    'level',
                    'xp',
                    'streak',
                    'show_level_xp',
                    'role',
                    'trainer_id',
                    'gym_data',
                    'show_gym',
                    'is_public_profile'
                ]
            });

            const sameGymUserIds = [userId];
            const sameCityUserIds = [];
            const gymMembersList = [];

            usersWithGym.forEach(u => {
                if (u.id === userId) return;
                const isFriend = friendIdsSet.has(u.id);
                if (!u.is_public_profile && !isFriend) return;
                if (u.show_gym === false && !isFriend) return;

                const uGym = parseGymDataSafe(u.gym_data);
                if (!uGym) return;

                const matchType = classifyGymMatchType(myGym, uGym);
                if (!matchType) return;

                userGymMatchMap.set(u.id, matchType);
                if (matchType === 'same_gym') {
                    sameGymUserIds.push(u.id);
                } else if (matchType === 'same_city') {
                    sameCityUserIds.push(u.id);
                }

                const cleanUser = publicUserData(u);
                gymMembersList.push({
                    id: cleanUser.id,
                    username: cleanUser.username,
                    profile_image_url: cleanUser.profile_image_url,
                    level: cleanUser.show_level_xp ? cleanUser.level : null,
                    xp: cleanUser.show_level_xp ? cleanUser.xp : null,
                    streak: cleanUser.streak || 0,
                    role: cleanUser.role,
                    trainer_id: cleanUser.trainer_id,
                    gymName: uGym.name || null,
                    gymCity: uGym.city || null,
                    matchType,
                    isFriend,
                    hasPendingRequest: pendingIdsSet.has(u.id)
                });
            });

            gymMembersList.sort((a, b) => {
                if (a.matchType === 'same_gym' && b.matchType !== 'same_gym') return -1;
                if (b.matchType === 'same_gym' && a.matchType !== 'same_gym') return 1;
                return (b.streak || 0) - (a.streak || 0) || (b.xp || 0) - (a.xp || 0);
            });

            gymMeta.sameGymCount = sameGymUserIds.length - 1;
            gymMeta.sameCityCount = sameCityUserIds.length;
            gymMeta.gymMembers = gymMembersList.slice(0, 24);

            if (scope === 'gym') {
                if (gymSubFilter === 'same_gym') {
                    targetUserIds = Array.from(new Set(sameGymUserIds));
                } else if (gymSubFilter === 'same_city') {
                    targetUserIds = Array.from(new Set([...sameCityUserIds, userId]));
                } else {
                    targetUserIds = Array.from(new Set([...sameGymUserIds, ...sameCityUserIds]));
                }
            }
        } else if (scope === 'gym') {
            targetUserIds = [];
        }

        if (scope === 'global') {
            const publicUsers = await User.findAll({
                where: { is_public_profile: true },
                attributes: ['id']
            });
            targetUserIds = Array.from(new Set([...publicUsers.map(u => u.id), userId]));
        }

        if (scope === 'gym' && !myGym) {
            res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
            return res.json({
                feed: [],
                hasOlder: false,
                scope,
                gymMeta
            });
        }

        // Ventana estricta de 7 días por defecto (y acceso al histórico completo bajo demanda)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        sevenDaysAgo.setHours(0, 0, 0, 0);

        // Reglas estrictas de privacidad del muro:
        // - Global: SOLO entrenamientos en "Todo el mundo" (visibility === 'public')
        // - Mi Gimnasio: entrenamientos en "Todo el mundo" (visibility === 'public'), o en "Solo Amigos" si además ese compañero ya es tu amigo
        // - Amigos: entrenamientos de tus amigos y tuyos en "Solo Amigos" ('friends') o "Todo el mundo" ('public')
        const buildWhereClause = (withDateLimit, isOlderCheck = false) => {
            const safeTargetIds = targetUserIds.length > 0 ? targetUserIds : [-1];
            let clause;

            if (scope === 'friends') {
                clause = {
                    user_id: { [Op.in]: safeTargetIds },
                    [Op.or]: [{ visibility: 'friends' }, { visibility: 'public' }, { visibility: null }]
                };
            } else if (scope === 'gym') {
                const gymFriendIds = safeTargetIds.filter(id => friendIdsSet.has(id) || id === userId);
                if (gymFriendIds.length > 0) {
                    clause = {
                        [Op.or]: [
                            {
                                user_id: { [Op.in]: safeTargetIds },
                                visibility: 'public'
                            },
                            {
                                user_id: { [Op.in]: gymFriendIds },
                                [Op.or]: [{ visibility: 'friends' }, { visibility: 'public' }, { visibility: null }]
                            }
                        ]
                    };
                } else {
                    clause = {
                        user_id: { [Op.in]: safeTargetIds },
                        visibility: 'public'
                    };
                }
            } else {
                // scope === 'global' -> exclusivamente entrenamientos marcados como "Todo el mundo" ('public')
                clause = {
                    user_id: { [Op.in]: safeTargetIds },
                    visibility: 'public'
                };
            }

            if (isOlderCheck) {
                clause.workout_date = { [Op.lt]: sevenDaysAgo };
            } else if (withDateLimit) {
                clause.workout_date = { [Op.gte]: sevenDaysAgo };
            }
            return clause;
        };

        const queryLogs = async (withDateLimit, limitCount) =>
            WorkoutLog.findAll({
                where: buildWhereClause(withDateLimit),
                order: [
                    ['workout_date', 'DESC'],
                    [{ model: WorkoutComment, as: 'Comments' }, 'created_at', 'ASC'],
                    [{ model: WorkoutLogDetail, as: 'WorkoutLogDetails' }, 'id', 'ASC']
                ],
                limit: limitCount,
                include: [
                    {
                        model: User,
                        as: 'user',
                        attributes: [
                            'id',
                            'username',
                            'profile_image_url',
                            'streak',
                            'level',
                            'xp',
                            'show_level_xp',
                            'role',
                            'trainer_id',
                            'gym_data',
                            'show_gym',
                            'is_public_profile',
                            'unlocked_badges'
                        ]
                    },
                    {
                        model: Routine,
                        as: 'routine',
                        attributes: ['id', 'name', 'image_url', 'folder'],
                        include: [
                            {
                                model: RoutineExercise,
                                as: 'RoutineExercises',
                                attributes: ['id', 'name', 'exercise_order', 'image_url_start'],
                                include: [
                                    {
                                        model: ExerciseList,
                                        attributes: ['image_url_start']
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        model: WorkoutLogDetail,
                        as: 'WorkoutLogDetails',
                        include: [
                            {
                                model: WorkoutLogSet,
                                as: 'WorkoutLogSets',
                                attributes: ['weight_kg', 'reps', 'set_number']
                            }
                        ]
                    },
                    {
                        model: WorkoutLike,
                        as: 'Likes',
                        attributes: ['id', 'user_id', 'reaction_type']
                    },
                    {
                        model: WorkoutComment,
                        as: 'Comments',
                        attributes: ['id', 'comment', 'created_at', 'user_id'],
                        include: [
                            {
                                model: User,
                                as: 'user',
                                attributes: ['id', 'username', 'profile_image_url', 'role', 'trainer_id', 'unlocked_badges']
                            }
                        ]
                    }
                ]
            });

        const effectiveIncludeOlder = includeOlder;
        const logs = await queryLogs(!effectiveIncludeOlder, effectiveIncludeOlder ? 50 : 25);

        // 3. OPTIMIZACIÓN MASIVA: Obtener SOLO los nombres de ejercicios presentes en ESTOS entrenamientos
        const uniqueExerciseNamesInFeed = new Set();
        logs.forEach(log => {
            if (log.WorkoutLogDetails) {
                log.WorkoutLogDetails.forEach(detail => {
                    if (detail.exercise_name) {
                        uniqueExerciseNamesInFeed.add(detail.exercise_name);
                    }
                });
            }
        });

        const relevantExercises =
            uniqueExerciseNamesInFeed.size > 0
                ? await ExerciseList.findAll({
                      where: {
                          name: { [Op.in]: Array.from(uniqueExerciseNamesInFeed) }
                      },
                      attributes: ['name', 'image_url_start', 'video_url']
                  })
                : [];

        const exerciseDictionary = {};
        relevantExercises.forEach(ex => {
            exerciseDictionary[ex.name.toLowerCase()] = ex;
        });

        const formattedFeed = logs.map(log => {
            const logData = log.toJSON();
            const likes = logData.Likes || [];
            const rawAuthor = logData.user || {};
            const isMe = logData.user_id === userId;
            const isFriend = friendIdsSet.has(logData.user_id);

            const parsedAuthorGym =
                rawAuthor.show_gym !== false || isMe ? parseGymDataSafe(rawAuthor.gym_data) : null;

            const gymMatchType =
                userGymMatchMap.get(logData.user_id) ||
                (myGym && parsedAuthorGym ? classifyGymMatchType(myGym, parsedAuthorGym) : null);

            const sanitizedAuthor = publicUserData(rawAuthor);
            if (sanitizedAuthor) {
                delete sanitizedAuthor.gym_data;
                sanitizedAuthor.level = sanitizedAuthor.show_level_xp ? sanitizedAuthor.level : null;
                sanitizedAuthor.xp = sanitizedAuthor.show_level_xp ? sanitizedAuthor.xp : null;
                sanitizedAuthor.gym_name = parsedAuthorGym?.name || null;
                sanitizedAuthor.gym_city = parsedAuthorGym?.city || null;
                sanitizedAuthor.gym_verified = !!parsedAuthorGym?.isVerified;
                sanitizedAuthor.gym_match_type = gymMatchType;
                sanitizedAuthor.is_friend = isFriend;
                sanitizedAuthor.has_pending_request = pendingIdsSet.has(logData.user_id);
            }

            logData.user = sanitizedAuthor;
            logData.Comments = (logData.Comments || []).map(comment => ({
                ...comment,
                user: publicUserData(comment.user)
            }));

            if (logData.WorkoutLogDetails) {
                // Orden canónico de la rutina asociada (si existe)
                const routineExercises = (logData.routine?.RoutineExercises || []).slice().sort((a, b) => {
                    const orderA = a.exercise_order !== undefined && a.exercise_order !== null ? Number(a.exercise_order) : 0;
                    const orderB = b.exercise_order !== undefined && b.exercise_order !== null ? Number(b.exercise_order) : 0;
                    return orderA - orderB;
                });

                const routineOrderMap = new Map();
                routineExercises.forEach((re, idx) => {
                    if (re.name) {
                        const norm = re.name.toLowerCase().trim();
                        if (!routineOrderMap.has(norm)) {
                            routineOrderMap.set(norm, idx);
                        }
                    }
                });

                logData.WorkoutLogDetails = logData.WorkoutLogDetails.map(detail => {
                    const matchingEx = exerciseDictionary[detail.exercise_name?.toLowerCase()];

                    let validSets = [];
                    if (detail.WorkoutLogSets) {
                        validSets = detail.WorkoutLogSets
                            .filter(s => parseFloat(s.weight_kg) > 0 || parseInt(s.reps) > 0)
                            .sort((a, b) => a.set_number - b.set_number);
                    }

                    return {
                        ...detail,
                        image_url: matchingEx ? matchingEx.image_url_start : null,
                        video_url: matchingEx ? matchingEx.video_url : null,
                        WorkoutLogSets: validSets
                    };
                });

                // Ordenar los ejercicios según el orden de la rutina o por orden de ejecución/creación (id)
                logData.WorkoutLogDetails.sort((a, b) => {
                    const nameA = (a.exercise_name || '').toLowerCase().trim();
                    const nameB = (b.exercise_name || '').toLowerCase().trim();
                    const hasA = routineOrderMap.has(nameA);
                    const hasB = routineOrderMap.has(nameB);

                    if (hasA && hasB) return routineOrderMap.get(nameA) - routineOrderMap.get(nameB);
                    if (hasA) return -1;
                    if (hasB) return 1;
                    return (a.id || 0) - (b.id || 0);
                });
            }

            const reactionsCounts = {
                fire: 0,
                beast: 0,
                respect: 0,
                pr: 0
            };
            let myReaction = null;

            likes.forEach(like => {
                const rType = ['fire', 'beast', 'respect', 'pr'].includes(like.reaction_type)
                    ? like.reaction_type
                    : 'fire';
                reactionsCounts[rType] = (reactionsCounts[rType] || 0) + 1;
                if (like.user_id === userId) {
                    myReaction = rType;
                }
            });

            return {
                ...logData,
                likesCount: likes.length,
                hasLiked: !!myReaction,
                myReaction,
                reactionsCounts
            };
        });

        // Comprobar si existen publicaciones más antiguas de 7 días disponibles
        let hasOlderPosts = false;
        if (!effectiveIncludeOlder && targetUserIds.length > 0) {
            const olderLog = await WorkoutLog.findOne({
                where: buildWhereClause(false, true),
                attributes: ['id']
            });
            hasOlderPosts = !!olderLog;
        }

        res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.json({
            feed: formattedFeed,
            hasOlder: hasOlderPosts,
            isShowingOlder: effectiveIncludeOlder,
            scope,
            gymMeta
        });
    } catch (error) {
        console.error("Error en getFeed:", error);
        res.status(500).json({ error: error.message });
    }
};

const REACTION_META = {
    fire: { label: 'Fuego', verb: 'le dio Fuego a' },
    beast: { label: 'Modo Bestia', verb: 'reconoció como Bestia' },
    respect: { label: 'Respeto', verb: 'mostró Respeto por' },
    pr: { label: 'PR / Récord', verb: 'celebró tu PR en' }
};

const buildWorkoutReactionsSnapshot = async (workoutId, userId) => {
    const allLikes = await WorkoutLike.findAll({
        where: { workout_id: workoutId },
        attributes: ['user_id', 'reaction_type'],
        raw: true
    });
    const reactionsCounts = { fire: 0, beast: 0, respect: 0, pr: 0 };
    let myReaction = null;
    for (const like of allLikes) {
        const rType = ['fire', 'beast', 'respect', 'pr'].includes(like.reaction_type) ? like.reaction_type : 'fire';
        reactionsCounts[rType] = (reactionsCounts[rType] || 0) + 1;
        if (Number(like.user_id) === Number(userId)) {
            myReaction = rType;
        }
    }
    return {
        likesCount: allLikes.length,
        hasLiked: !!myReaction,
        myReaction,
        reactionsCounts
    };
};

export const toggleLike = async (req, res) => {
    try {
        const { workoutId } = req.params;
        const userId = req.user.userId;
        const rawReaction = String(req.body?.reactionType || 'fire').toLowerCase();
        const reactionType = ['fire', 'beast', 'respect', 'pr'].includes(rawReaction) ? rawReaction : 'fire';
        const io = req.app.get('io');

        const existingLike = await WorkoutLike.findOne({
            where: { user_id: userId, workout_id: workoutId }
        });

        if (existingLike) {
            const currentType = existingLike.reaction_type || 'fire';
            if (currentType === reactionType) {
                await existingLike.destroy();
                const snapshot = await buildWorkoutReactionsSnapshot(workoutId, userId);
                return res.json({ success: true, liked: false, reactionType: null, ...snapshot });
            } else {
                existingLike.reaction_type = reactionType;
                await existingLike.save();
                if (io) {
                    const workout = await WorkoutLog.findByPk(workoutId, { attributes: ['user_id'] });
                    if (workout && workout.user_id !== userId) {
                        io.to(workout.user_id.toString()).emit('feed_update');
                    }
                }
                const snapshot = await buildWorkoutReactionsSnapshot(workoutId, userId);
                return res.json({ success: true, liked: true, reactionType, ...snapshot });
            }
        } else {
            await WorkoutLike.create({
                user_id: userId,
                workout_id: workoutId,
                reaction_type: reactionType
            });

            // Notificar al dueño del entrenamiento con contexto real de ejercicio/rutina y contador de atletas
            const workout = await WorkoutLog.findByPk(workoutId, {
                include: [
                    {
                        model: WorkoutLogDetail,
                        as: 'WorkoutLogDetails',
                        attributes: ['exercise_name']
                    }
                ]
            });

            if (workout && workout.user_id !== userId) {
                const [liker, totalReactions] = await Promise.all([
                    User.findByPk(userId, { attributes: ['username'] }),
                    WorkoutLike.count({ where: { workout_id: workoutId } })
                ]);

                const likerName = liker?.username || 'Un atleta';
                const starExercise = workout.WorkoutLogDetails?.[0]?.exercise_name;
                const workoutTarget = starExercise || workout.routine_name || 'tu entrenamiento';
                const meta = REACTION_META[reactionType] || REACTION_META.fire;

                const notifTitle =
                    totalReactions >= 2
                        ? `¡A ${totalReactions} atletas les flipó tu entreno!`
                        : `¡Nueva reacción: ${meta.label}!`;

                const notifMessage =
                    totalReactions >= 2
                        ? `A ${likerName} y ${totalReactions - 1} atleta${totalReactions - 1 > 1 ? 's' : ''} más les flipó tu récord en ${workoutTarget} (${meta.label}).`
                        : `${likerName} ${meta.verb} ${workoutTarget}.`;

                await createNotification(workout.user_id, {
                    type: 'success',
                    title: notifTitle,
                    message: notifMessage,
                    data: { url: `/social?tab=feed`, workoutId: String(workoutId), reactionType }
                });

                if (io) {
                    io.to(workout.user_id.toString()).emit('feed_update');
                    io.to(workout.user_id.toString()).emit('new_notification');
                }
            }

            // Gamification
            try {
                const { trackChallenge } = await import('../services/challengeService.js');
                await trackChallenge(userId, 'social_like_post', 1);
            } catch (err) {}

            const snapshot = await buildWorkoutReactionsSnapshot(workoutId, userId);
            return res.json({ success: true, liked: true, reactionType, ...snapshot });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const addComment = async (req, res) => {
    try {
        const { workoutId } = req.params;
        const { comment } = req.body;
        const userId = req.user.userId;
        const io = req.app.get('io');

        const cleanComment = sanitizePlainText(comment);
        if (!comment || !cleanComment) {
            return res.status(400).json({ error: 'El comentario no puede estar vacío' });
        }

        const newComment = await WorkoutComment.create({
            user_id: userId,
            workout_id: workoutId,
            comment: cleanComment
        });

        // Cargar usuario para devolver el comentario completo al frontend
        const commentWithUser = await WorkoutComment.findByPk(newComment.id, {
            include: [{
                model: User,
                as: 'user',
                attributes: ['id', 'username', 'profile_image_url']
            }]
        });

        // Notificar al dueño con previsualización del comentario y ejercicio/rutina
        const workout = await WorkoutLog.findByPk(workoutId, {
            include: [
                {
                    model: WorkoutLogDetail,
                    as: 'WorkoutLogDetails',
                    attributes: ['exercise_name']
                }
            ]
        });
        if (workout && workout.user_id !== userId) {
            const commenter = await User.findByPk(userId, { attributes: ['username'] });
            const starExercise = workout.WorkoutLogDetails?.[0]?.exercise_name;
            const workoutTarget = starExercise || workout.routine_name || 'tu entrenamiento';
            const snippet = cleanComment.length > 65 ? `${cleanComment.slice(0, 62)}...` : cleanComment;

            await createNotification(workout.user_id, {
                type: 'info',
                title: `${commenter?.username || 'Un atleta'} comentó tu sesión`,
                message: `En ${workoutTarget}: "${snippet}"`,
                data: { url: `/social?tab=feed`, workoutId: String(workoutId) }
            });
            if (io) {
                io.to(workout.user_id.toString()).emit('feed_update');
                io.to(workout.user_id.toString()).emit('new_notification');
            }
        }

        // Gamification
        try {
            const { trackChallenge } = await import('../services/challengeService.js');
            await trackChallenge(userId, 'social_comment_post', 1);
        } catch (err) {}

        res.json(commentWithUser);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const deleteComment = async (req, res) => {
    try {
        const { commentId } = req.params;
        const userId = req.user.userId;

        const comment = await WorkoutComment.findOne({
            where: { id: commentId }
        });

        if (!comment) {
            return res.status(404).json({ error: 'Comentario no encontrado' });
        }

        // Permitir borrar si es el autor del comentario, o si es el dueño del entrenamiento
        const workout = await WorkoutLog.findByPk(comment.workout_id);
        const isWorkoutOwner = workout && workout.user_id === userId;

        // Comprobación de si el usuario es administrador
        const user = await User.findByPk(userId, { attributes: ['role'] });
        const isAdmin = user && user.role === 'admin';

        if (comment.user_id !== userId && !isWorkoutOwner && !isAdmin) {
            return res.status(403).json({ error: 'No tienes permiso para borrar este comentario' });
        }

        await comment.destroy();
        
        res.json({ success: true, message: 'Comentario eliminado' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
