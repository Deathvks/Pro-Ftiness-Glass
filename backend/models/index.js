/* backend/models/index.js */
import sequelize from "../db.js";
import { DataTypes } from 'sequelize';

// 1. Importa todos los modelos existentes
import User from './userModel.js';
import Routine from './routineModel.js';
import RoutineAssignment from './routineAssignmentModel.js';
import RoutineExercise from './exerciseModel.js';
import WorkoutLog from './workoutModel.js';
import BodyWeightLog from './bodyweightModel.js';
import BodyMeasurementLog from './bodyMeasurementModel.js';
import WorkoutLogDetail from './workoutLogDetailModel.js';
import WorkoutLogSet from './workoutLogSetModel.js';
import ExerciseList from './exerciseListModel.js';
import PersonalRecord from './personalRecordModel.js';
import NutritionLog from './nutritionLogModel.js';
import WaterLog from './waterLogModel.js';
import FavoriteMeal from './favoriteMealModel.js';
import CreatinaLog from './creatinaLogModel.js';
import TemplateRoutine from './templateRoutineModel.js';
import TemplateRoutineExercise from './templateRoutineExerciseModel.js';
import PushSubscription from './pushSubscriptionModel.js';
import Notification from './notificationModel.js';
import PushDeliveryLog from './pushDeliveryLogModel.js';
import EmailDeliveryLog from './emailDeliveryLogModel.js';
import './emailConsentEventModel.js';
import UserSession from './userSessionModel.js';
import UserPasskey from './userPasskeyModel.js';
import Friendship from './friendshipModel.js';
import BugReport from './bugReportModel.js';
import AppRating from './appRatingModel.js';
import UserChallenge from './userChallengeModel.js';
import Message from './messageModel.js';
import UploadLog from './uploadLogModel.js';
import News from './newsModel.js';
import NewsVisitLog from './newsVisitLogModel.js';
import RetentionRescueLog from './retentionRescueLogModel.js';
import LeadAssignmentLog from './leadAssignmentLogModel.js';
import AiActivityLog from './aiActivityLogModel.js';
import AdminEmailMeta from './adminEmailMetaModel.js';
import AdminEmailRule from './adminEmailRuleModel.js';

// Nuevos modelos de Squads
import Squad from './squadModel.js';
import SquadMember from './squadMemberModel.js';
import SystemSettings from './systemSettingsModel.js';

// Nuevos modelos de Feed (Likes y Comentarios en Entrenamientos)
import WorkoutLike from './workoutLikeModel.js';
import WorkoutComment from './workoutCommentModel.js';

// Nuevos modelos de Seguridad
import SecurityLog from './securityLogModel.js';
import IpBlacklist from './ipBlacklistModel.js';

// 2. Importa las factorías de los nuevos modelos de Historias
import storyFactory from './storyModel.js';
import storyLikeFactory from './storyLikeModel.js';
import storyViewFactory from './storyViewModel.js';
import XpLog from './xpLogModel.js';

// 3. Inicializa los modelos de Historias
const Story = storyFactory(sequelize, DataTypes);
const StoryLike = storyLikeFactory(sequelize, DataTypes);
const StoryView = storyViewFactory(sequelize, DataTypes);

// 4. Configuración de las asociaciones

// --- Usuarios y Rutinas ---
User.hasMany(Routine, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'Routines' });
Routine.belongsTo(User, { foreignKey: 'user_id' });

// --- Retos / Gamificación ---
User.hasMany(UserChallenge, { foreignKey: 'userId', onDelete: 'CASCADE', as: 'Challenges' });
UserChallenge.belongsTo(User, { foreignKey: 'userId' });

// --- Logs de Entrenamiento ---
User.hasMany(WorkoutLog, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'WorkoutLogs' });
WorkoutLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' }); // Añadido alias 'user' para el feed

WorkoutLog.belongsTo(Routine, { foreignKey: 'routine_id', as: 'routine' });
Routine.hasMany(WorkoutLog, { foreignKey: 'routine_id', as: 'workoutLogs' });

// --- Feed: Likes y Comentarios en Entrenamientos ---
WorkoutLog.hasMany(WorkoutLike, { foreignKey: 'workout_id', as: 'Likes', onDelete: 'CASCADE' });
WorkoutLike.belongsTo(WorkoutLog, { foreignKey: 'workout_id', as: 'workout' });
User.hasMany(WorkoutLike, { foreignKey: 'user_id', as: 'WorkoutLikes', onDelete: 'CASCADE' });
WorkoutLike.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

WorkoutLog.hasMany(WorkoutComment, { foreignKey: 'workout_id', as: 'Comments', onDelete: 'CASCADE' });
WorkoutComment.belongsTo(WorkoutLog, { foreignKey: 'workout_id', as: 'workout' });
User.hasMany(WorkoutComment, { foreignKey: 'user_id', as: 'WorkoutComments', onDelete: 'CASCADE' });
WorkoutComment.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// --- Métricas Corporales ---
User.hasMany(BodyWeightLog, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'BodyWeightLogs' });
BodyWeightLog.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(BodyMeasurementLog, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'BodyMeasurementLogs' });
BodyMeasurementLog.belongsTo(User, { foreignKey: 'user_id' });

// --- Nutrición e Hidratación ---
User.hasMany(NutritionLog, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'NutritionLogs' });
NutritionLog.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(WaterLog, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'WaterLogs' });
WaterLog.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(FavoriteMeal, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'FavoriteMeals' });
FavoriteMeal.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(CreatinaLog, { foreignKey: 'user_id', as: 'creatinaLogs' });
CreatinaLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// --- Detalles de Rutinas y Ejercicios ---
Routine.hasMany(RoutineExercise, { foreignKey: 'routine_id', onDelete: 'CASCADE', as: 'RoutineExercises' });
RoutineExercise.belongsTo(Routine, { foreignKey: 'routine_id' });

WorkoutLog.hasMany(WorkoutLogDetail, { foreignKey: 'workout_log_id', onDelete: 'CASCADE', as: 'WorkoutLogDetails' });
WorkoutLogDetail.belongsTo(WorkoutLog, { foreignKey: 'workout_log_id' });

WorkoutLogDetail.hasMany(WorkoutLogSet, { foreignKey: 'log_detail_id', onDelete: 'CASCADE', as: 'WorkoutLogSets' });
WorkoutLogSet.belongsTo(WorkoutLogDetail, { foreignKey: 'log_detail_id' });

ExerciseList.hasMany(RoutineExercise, { foreignKey: 'exercise_list_id' });
RoutineExercise.belongsTo(ExerciseList, { foreignKey: 'exercise_list_id' });

// --- Otros ---
User.hasMany(PersonalRecord, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'PersonalRecords' });
PersonalRecord.belongsTo(User, { foreignKey: 'user_id' });

TemplateRoutine.hasMany(TemplateRoutineExercise, { foreignKey: 'template_routine_id', as: 'TemplateRoutineExercises' });
TemplateRoutineExercise.belongsTo(TemplateRoutine, { foreignKey: 'template_routine_id' });

User.hasMany(PushSubscription, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'PushSubscriptions' });
PushSubscription.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(Notification, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'Notifications' });
Notification.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(PushDeliveryLog, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'PushDeliveryLogs' });
PushDeliveryLog.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(UserSession, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'Sessions' });
UserSession.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(UserPasskey, { foreignKey: 'user_id', onDelete: 'CASCADE', as: 'Passkeys' });
UserPasskey.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(AppRating, { foreignKey: 'user_id' });
AppRating.belongsTo(User, { foreignKey: 'user_id' });
User.hasMany(BugReport, { foreignKey: 'user_id', as: 'reports' });
BugReport.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
BugReport.belongsTo(User, { foreignKey: 'resolved_by', as: 'resolver' });

// --- Amistades ---
User.hasMany(Friendship, { foreignKey: 'requester_id', as: 'SentRequests' });
User.hasMany(Friendship, { foreignKey: 'addressee_id', as: 'ReceivedRequests' });
Friendship.belongsTo(User, { foreignKey: 'requester_id', as: 'Requester' });
Friendship.belongsTo(User, { foreignKey: 'addressee_id', as: 'Addressee' });

// --- HISTORIAS ---
User.hasMany(Story, { foreignKey: 'user_id', as: 'stories', onDelete: 'CASCADE' });
Story.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Story.hasMany(StoryLike, { foreignKey: 'story_id', as: 'likes', onDelete: 'CASCADE' });
StoryLike.belongsTo(Story, { foreignKey: 'story_id', as: 'story' });
User.hasMany(StoryLike, { foreignKey: 'user_id', as: 'likedStories' });
StoryLike.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Story.hasMany(StoryView, { foreignKey: 'story_id', as: 'views', onDelete: 'CASCADE' });
StoryView.belongsTo(Story, { foreignKey: 'story_id', as: 'story' });
User.hasMany(StoryView, { foreignKey: 'user_id', as: 'viewedStories' });
StoryView.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// --- SQUADS / CLANES (Nuevas Asociaciones) ---
User.belongsToMany(Squad, { through: SquadMember, foreignKey: 'user_id', as: 'Squads' });
Squad.belongsToMany(User, { through: SquadMember, foreignKey: 'squad_id', as: 'Members' });
Squad.hasMany(SquadMember, { foreignKey: 'squad_id', as: 'SquadMemberships' });
SquadMember.belongsTo(Squad, { foreignKey: 'squad_id' });
User.hasMany(SquadMember, { foreignKey: 'user_id', as: 'UserSquadMemberships' });
SquadMember.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(XpLog, { foreignKey: 'user_id', as: 'XpLogs' });
XpLog.belongsTo(User, { foreignKey: 'user_id' });

// --- MENSAJES (Asesoría) ---
User.hasMany(Message, { foreignKey: 'sender_id', as: 'SentMessages' });
Message.belongsTo(User, { foreignKey: 'sender_id', as: 'Sender' });

User.hasMany(Message, { foreignKey: 'receiver_id', as: 'ReceivedMessages' });
Message.belongsTo(User, { foreignKey: 'receiver_id', as: 'Receiver' });


// --- RUTINAS DEL ENTRENADOR ---
Routine.belongsToMany(User, { through: RoutineAssignment, as: 'AssignedClients', foreignKey: 'routine_id', otherKey: 'client_id' });
User.belongsToMany(Routine, { through: RoutineAssignment, as: 'AssignedTrainerRoutines', foreignKey: 'client_id', otherKey: 'routine_id' });
Routine.hasMany(RoutineAssignment, { foreignKey: 'routine_id', as: 'Assignments' });
RoutineAssignment.belongsTo(Routine, { foreignKey: 'routine_id' });
User.hasMany(RoutineAssignment, { foreignKey: 'client_id', as: 'RoutineAssignments' });
RoutineAssignment.belongsTo(User, { foreignKey: 'client_id', as: 'Client' });

// --- SEGURIDAD ---
User.hasMany(SecurityLog, { foreignKey: 'userId', as: 'securityLogs' });
SecurityLog.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// --- NOTICIAS & TRACKER ---
News.hasMany(NewsVisitLog, { foreignKey: 'news_id', as: 'visitLogs' });
NewsVisitLog.belongsTo(News, { foreignKey: 'news_id', as: 'news' });
User.hasMany(NewsVisitLog, { foreignKey: 'user_id', as: 'newsVisitLogs' });
NewsVisitLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// --- RETENCIÓN Y RESCATE 72H ---
User.hasMany(RetentionRescueLog, { foreignKey: 'user_id', as: 'RetentionRescueLogs', onDelete: 'CASCADE' });
RetentionRescueLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// --- REGISTRO DE REPARTO AUTOMÁTICO DE LEADS ---
User.hasMany(LeadAssignmentLog, { foreignKey: 'client_id', as: 'LeadAssignmentLogs', onDelete: 'CASCADE' });
LeadAssignmentLog.belongsTo(User, { foreignKey: 'client_id', as: 'Client' });
LeadAssignmentLog.belongsTo(User, { foreignKey: 'trainer_id', as: 'Trainer' });
LeadAssignmentLog.belongsTo(User, { foreignKey: 'previous_trainer_id', as: 'PreviousTrainer' });
LeadAssignmentLog.belongsTo(User, { foreignKey: 'assigned_by_id', as: 'AssignedBy' });

// --- ACTIVIDAD DE IA POR USUARIO ---
User.hasMany(AiActivityLog, { foreignKey: 'user_id', as: 'AiActivityLogs', onDelete: 'CASCADE' });
AiActivityLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

const models = {
  sequelize,
  User,
  Routine,
  RoutineAssignment,
  RoutineExercise,
  WorkoutLog,
  WorkoutLogDetail,
  WorkoutLogSet,
  BodyWeightLog,
  BodyMeasurementLog,
  ExerciseList,
  PersonalRecord,
  NutritionLog,
  WaterLog,
  FavoriteMeal,
  TemplateRoutine,
  TemplateRoutineExercise,
  CreatinaLog,
  PushSubscription,
  Notification,
  PushDeliveryLog,
  EmailDeliveryLog,
  UserSession,
  UserPasskey,
  Friendship,
  BugReport,
    AppRating,
  Story,
  StoryLike,
  StoryView,
  XpLog,
  Squad,
  SquadMember,
  SystemSettings,
  WorkoutLike,
  WorkoutComment,
  UserChallenge,
  Message,
  SecurityLog,
  IpBlacklist,
  UploadLog,
  News,
  NewsVisitLog,
  RetentionRescueLog,
  LeadAssignmentLog,
  AiActivityLog,
  AdminEmailMeta,
  AdminEmailRule
};

export default models;


