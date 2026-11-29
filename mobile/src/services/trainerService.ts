import apiClient from '@/services/apiClient';
import type { RoleUser } from '@/utils/userRoleUtils';

export const TRAINING_DAYS = [['1', 'Lunes'], ['2', 'Martes'], ['3', 'Miércoles'], ['4', 'Jueves'], ['5', 'Viernes'], ['6', 'Sábado'], ['0', 'Domingo']] as const;

export type TrainerPerson = RoleUser & { id: number; name: string; username: string; profile_image_url?: string | null };
export type Anamnesis = Record<string, string | string[] | number | null>;
export type TrainerClient = TrainerPerson & {
  createdAt?: string;
  isActive: boolean;
  isLinked: boolean;
  isAnamnesisComplete: boolean;
  trainedToday: boolean;
  lastWorkoutDate?: string | null;
  daysSinceLastWorkout?: number | null;
  workoutsLast7d?: number;
  plannedDaysPerWeek?: number;
  adherenceStatus?: 'critical' | 'warning' | 'on_track';
  alerts?: string[];
  anamnesisData?: Anamnesis;
  weight?: number;
  height?: number;
  age?: number;
  gender?: string;
  goal?: string;
  activity_level?: number;
};
export type TrainerRoutine = {
  id: number;
  name: string;
  description?: string | null;
  folder?: string | null;
  image_url?: string | null;
  AssignedClients?: TrainerPerson[];
  RoutineExercises?: {
    id: number;
    exercise_list_id?: number | null;
    name: string;
    muscle_group?: string;
    sets: number;
    reps: string;
    rest_seconds?: number;
    exercise_order?: number;
    image_url_start?: string;
    image_url_end?: string;
    images?: string[];
  }[];
};
export type TrainerWorkoutSet = {
  id?: number;
  set_number?: number;
  weight_kg?: number | string | null;
  reps?: number | string | null;
  estimated1RM?: number | null;
};
export type TrainerWorkoutDetail = {
  id?: number;
  exercise_name?: string;
  best_set_weight?: number | string | null;
  WorkoutLogSets?: TrainerWorkoutSet[];
};
export type TrainerWorkout = {
  id: number;
  workout_date: string;
  routine_name?: string;
  duration_seconds?: number;
  WorkoutLogDetails?: TrainerWorkoutDetail[];
};

export type ClientBodyWeightEntry = {
  id: number;
  user_id: number;
  weight_kg: number | string;
  log_date: string;
};

export type ClientMeasurementEntry = {
  id: number;
  user_id: number;
  measure_type: string;
  value: number | string;
  unit?: string;
  log_date: string;
};

export type ClientNutritionEntry = {
  id: number;
  user_id: number;
  log_date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack' | string;
  description: string;
  calories?: number | null;
  protein_g?: number | null;
  carbs_g?: number | null;
  fats_g?: number | null;
  sugars_g?: number | null;
  weight_g?: number | null;
};

export type ClientWaterEntry = {
  id: number;
  user_id: number;
  log_date: string;
  quantity_ml: number;
};

export type ClientPersonalRecord = {
  id: number;
  user_id: number;
  exercise_name: string;
  weight_kg: number | string;
  date: string;
};

export type TrainerClientProgress = {
  trainerNotes: string;
  bodyWeight: ClientBodyWeightEntry[];
  bodyMeasurements: ClientMeasurementEntry[];
  nutritionLogs: ClientNutritionEntry[];
  waterLogs: ClientWaterEntry[];
  personalRecords: ClientPersonalRecord[];
};

export const trainerClients = (): Promise<TrainerClient[]> => apiClient('/trainer/clients');
export const trainerRoutines = (): Promise<TrainerRoutine[]> => apiClient('/trainer/routines');
export const trainerWorkouts = (id: number): Promise<TrainerWorkout[]> => apiClient(`/trainer/clients/${id}/workouts`);
export const trainerClientProgress = (id: number): Promise<TrainerClientProgress> =>
  apiClient(`/trainer/clients/${id}/progress`);
export const saveTrainerClientNotes = (id: number, notes: string): Promise<{ success: boolean; trainerNotes: string }> =>
  apiClient(`/trainer/clients/${id}/notes`, { method: 'PUT', body: { notes }, queueWhenOffline: false });
export type SeedDemoResult = {
  success: boolean;
  scope: string;
  message: string;
  clientProfile?: {
    weight?: number | null;
    height?: number | null;
    age?: number | null;
    gender?: string | null;
    goal?: string | null;
    activity_level?: number | null;
  };
};

export const seedTrainerClientDemoData = (
  id: number,
  scope: 'body' | 'nutrition' | 'workouts' | 'all'
): Promise<SeedDemoResult> =>
  apiClient(`/trainer/clients/${id}/demo-data`, { method: 'POST', body: { scope }, queueWhenOffline: false });
export const searchTrainerUsers = (query: string): Promise<TrainerPerson[]> => apiClient(`/trainer/users/search?q=${encodeURIComponent(query)}`);
export const createTrainerClient = (body: { name: string; surname1: string; surname2: string }): Promise<{ client: TrainerPerson; tempPassword?: string }> =>
  apiClient('/trainer/clients', { method: 'POST', body, queueWhenOffline: false });
export const duplicateTrainerRoutine = (
  id: number,
  body: { name?: string; clientId?: number | null; replaceAssignment?: boolean } = {}
): Promise<{ routine: TrainerRoutine }> =>
  apiClient(`/trainer/routines/${id}/duplicate`, { method: 'POST', body, queueWhenOffline: false });
export const changeTrainerClient = (id: number, action: 'link' | 'unlink') =>
  apiClient(`/trainer/clients/${id}/${action}`, { method: 'PUT', queueWhenOffline: false });
export const updateTrainerClient = (id: number, name: string, anamnesisData: Anamnesis) =>
  apiClient(`/trainer/clients/${id}`, { method: 'PUT', body: { name, anamnesisData }, queueWhenOffline: false });
export const saveTrainerAnamnesis = (id: number, anamnesisData: Anamnesis) =>
  apiClient(`/trainer/clients/${id}/anamnesis`, { method: 'POST', body: { anamnesisData }, queueWhenOffline: false });
export const assignTrainerRoutine = (id: number, clientIds: number[]) =>
  apiClient(`/trainer/routines/${id}/assign`, { method: 'PUT', body: { clientIds }, queueWhenOffline: false });
