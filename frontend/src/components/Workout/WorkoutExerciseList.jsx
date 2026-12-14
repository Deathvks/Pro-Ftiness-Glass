/* frontend/src/components/Workout/WorkoutExerciseList.jsx */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Glass } from 'glisse';
import WorkoutExerciseCard from './WorkoutExerciseCard';
import WorkoutSupersetCard from './WorkoutSupersetCard';

const WorkoutExerciseList = ({
  exerciseGroups,
  activeWorkoutExercises,
  hasWorkoutStarted,
  onSetSelectedExercise,
  onSetExerciseToReplace,
  onShowHistory,
  baseInputClasses,
  onUpdateSet,
  onAddDropset,
  onRemoveDropset,
  onToggleWarmup,
  onOpenRestModal,
  onDisabledInputClick,
  onDisabledButtonClick,
  normalizeDecimalInput,
  onShowSmartCoach,
}) => {
  const { t } = useTranslation('exercise_names');

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {exerciseGroups.map((group, groupIndex) => {
        // --- CASO SUPERSERIE ---
        if (group.length > 1) {
          // Usamos los IDs únicos unidos para forzar la actualización si alguno se reemplaza
          const groupKey = group.map(ex => ex.id).join('-');
          
          return (
            <WorkoutSupersetCard
              key={groupKey}
              group={group}
              allExercises={activeWorkoutExercises}
              t={t}
              hasWorkoutStarted={hasWorkoutStarted}
              onSetSelectedExercise={onSetSelectedExercise}
              onSetExerciseToReplace={onSetExerciseToReplace}
              onUpdateSet={onUpdateSet}
              onAddDropset={onAddDropset}
              onRemoveDropset={onRemoveDropset}
              onToggleWarmup={onToggleWarmup}
              onOpenRestModal={onOpenRestModal}
              onDisabledInputClick={onDisabledInputClick}
              onDisabledButtonClick={onDisabledButtonClick}
              baseInputClasses={baseInputClasses}
              onShowHistory={onShowHistory}
              onShowSmartCoach={onShowSmartCoach}
            />
          );
        }

        // --- CASO EJERCICIO INDIVIDUAL ---
        const exercise = group[0];
        const actualExIndex = activeWorkoutExercises.findIndex((ex) => ex.id === exercise.id);

        if (actualExIndex === -1) {
          console.error('Error: No se encontró el ejercicio en activeWorkout', exercise);
          return null;
        }

        return (
          <Glass
            variant="regular"
            data-glisse-refraction="off"
            // CORRECCIÓN: Usar el ID en lugar del índice para forzar un re-render nativo instantáneo
            key={exercise.id}
            className="app-glisse-workout-card p-0 sm:p-2 rounded-[32px] transition-all"
          >
            <WorkoutExerciseCard
              t={t}
              exercise={exercise}
              actualExIndex={actualExIndex}
              hasWorkoutStarted={hasWorkoutStarted}
              onSetSelectedExercise={onSetSelectedExercise}
              onSetExerciseToReplace={onSetExerciseToReplace}
              onShowHistory={onShowHistory}
              onShowSmartCoach={onShowSmartCoach}
              baseInputClasses={baseInputClasses}
              onUpdateSet={onUpdateSet}
              onAddDropset={onAddDropset}
              onRemoveDropset={onRemoveDropset}
              onToggleWarmup={onToggleWarmup}
              onOpenRestModal={onOpenRestModal}
              onDisabledInputClick={onDisabledInputClick}
              onDisabledButtonClick={onDisabledButtonClick}
              normalizeDecimalInput={normalizeDecimalInput}
            />
          </Glass>
        );
      })}
    </div>
  );
};

export default WorkoutExerciseList;