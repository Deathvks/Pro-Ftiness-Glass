/* frontend/src/pages/OnboardingScreen.jsx */
import React, { useState, useEffect } from 'react';
import {
  ArrowDown, Minus, ArrowUp, Edit, ChevronRight,
  Check, Activity, Scale, User, Target, ChevronLeft, Sparkles,
  Coffee, Footprints, Dumbbell, Trophy, Loader2, Flame, Shield
} from 'lucide-react';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../hooks/useToast';
import Spinner from '../components/Spinner';
import { createRoutine } from '../services/routineService';
// import { getTemplateRoutines } from '../services/templateRoutineService'; 
import { getExerciseList } from '../services/exerciseService';
import { setStoredAppMode, setStoredCardioDiscipline } from '../utils/appMode';

// --- ESTILOS (Animaciones) ---
const styles = `
  @keyframes slide-in-right {
    from { opacity: 0; transform: translateX(50px); }
    to { opacity: 1; transform: translateX(0); }
  }
  @keyframes slide-in-left {
    from { opacity: 0; transform: translateX(-50px); }
    to { opacity: 1; transform: translateX(0); }
  }
  @keyframes float {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-10px); }
  }
  .animate-slide-right { animation: slide-in-right 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards; }
  .animate-slide-left { animation: slide-in-left 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards; }
  .animate-float { animation: float 6s ease-in-out infinite; }
  
  /* Stagger delays */
  .delay-100 { animation-delay: 100ms; opacity: 0; animation-fill-mode: forwards; }
  .delay-200 { animation-delay: 200ms; opacity: 0; animation-fill-mode: forwards; }
  .delay-300 { animation-delay: 300ms; opacity: 0; animation-fill-mode: forwards; }
  .delay-400 { animation-delay: 400ms; opacity: 0; animation-fill-mode: forwards; }
  .delay-500 { animation-delay: 500ms; opacity: 0; animation-fill-mode: forwards; }
`;

// --- CONFIGURACIÓN DE RUTINAS DIVIDIDAS (3 DÍAS) ---
const SPLIT_ROUTINES_CONFIG = {
  lose: [
    {
      name: 'Día 1: Circuito Metabólico A',
      description: 'Alta intensidad enfocada en tren inferior y cardio.',
      keywords: ['Squat', 'Sentadilla', 'Zancada', 'Lunge', 'Burpee', 'Jumping', 'Comba'],
      sets: 4, reps: '15-20'
    },
    {
      name: 'Día 2: Circuito Metabólico B',
      description: 'Enfoque en tren superior y core para quemar calorías.',
      keywords: ['Push Up', 'Flexiones', 'Plank', 'Plancha', 'Row', 'Remo', 'Mountain', 'Escalador'],
      sets: 4, reps: '12-15'
    },
    {
      name: 'Día 3: Full Body Burn',
      description: 'Rutina de cuerpo completo para maximizar el gasto energético semanal.',
      keywords: ['Deadlift', 'Peso Muerto', 'Press', 'Thruster', 'Swing', 'Kettlebell', 'Cardio'],
      sets: 3, reps: '15'
    }
  ],
  gain: [
    {
      name: 'Día 1: Empuje (Push)',
      description: 'Pecho, Hombros y Tríceps. Enfoque en fuerza e hipertrofia.',
      keywords: ['Bench Press', 'Press de Banca', 'Overhead', 'Militar', 'Push Up', 'Flexiones', 'Triceps', 'Lateral', 'Aperturas', 'Fly'],
      sets: 3, reps: '8-12'
    },
    {
      name: 'Día 2: Tracción (Pull)',
      description: 'Espalda y Bíceps. Construcción de la cadena posterior.',
      keywords: ['Pull Up', 'Dominada', 'Row', 'Remo', 'Deadlift', 'Peso Muerto', 'Curl', 'Jalón', 'Lat'],
      sets: 3, reps: '8-12'
    },
    {
      name: 'Día 3: Pierna (Legs)',
      description: 'Entrenamiento completo de tren inferior.',
      keywords: ['Squat', 'Sentadilla', 'Leg Press', 'Prensa', 'Lunge', 'Zancada', 'Extension', 'Curl Femoral', 'Calf', 'Gemelo'],
      sets: 4, reps: '10-12'
    }
  ],
  recomp: [
    {
      name: 'Día 1: Torso Pesado',
      description: 'Fuerza para la parte superior del cuerpo.',
      keywords: ['Press de Banca', 'Bench', 'Row', 'Remo', 'Militar', 'Overhead', 'Pull Up', 'Dominada'],
      sets: 4, reps: '6-8'
    },
    {
      name: 'Día 2: Pierna Pesada',
      description: 'Fuerza y potencia para el tren inferior.',
      keywords: ['Squat', 'Sentadilla', 'Deadlift', 'Peso Muerto', 'Prensa', 'Leg Press', 'Hip Thrust'],
      sets: 4, reps: '6-8'
    },
    {
      name: 'Día 3: Full Body Hipertrofia',
      description: 'Volumen y bombeo para todo el cuerpo.',
      keywords: ['Curl', 'Extension', 'Lateral', 'Fly', 'Aperturas', 'Zancada', 'Lunge', 'Face Pull'],
      sets: 3, reps: '12-15'
    }
  ],
  maintain: [
    {
      name: 'Día 1: Full Body A',
      description: 'Ejercicios compuestos básicos.',
      keywords: ['Squat', 'Sentadilla', 'Bench', 'Press de Banca', 'Row', 'Remo'],
      sets: 3, reps: '10'
    },
    {
      name: 'Día 2: Movilidad y Core',
      description: 'Recuperación activa, abdominales y estabilidad.',
      keywords: ['Plank', 'Plancha', 'Crunch', 'Abdominal', 'Stretch', 'Estiramiento', 'Yoga', 'Bird Dog'],
      sets: 3, reps: '15'
    },
    {
      name: 'Día 3: Full Body B',
      description: 'Variaciones de ejercicios compuestos.',
      keywords: ['Deadlift', 'Peso Muerto', 'Militar', 'Press', 'Lunge', 'Zancada', 'Dominada', 'Pull Up'],
      sets: 3, reps: '10'
    }
  ]
};

// --- COMPONENTES UI ---

const AnimContainer = ({ children, direction }) => (
  <div className={direction === 'right' ? 'animate-slide-right' : 'animate-slide-left'}>
    {children}
  </div>
);

const StoryProgress = ({ total, current }) => (
  <div className="flex gap-2 w-full px-6 pt-[calc(var(--safe-top)+1.5rem)] z-50">
    {Array.from({ length: total }).map((_, idx) => (
      <div key={idx} className="h-1.5 flex-1 bg-white/10 rounded-full overflow-hidden backdrop-blur-sm">
        <div
          className={`h-full bg-accent transition-all duration-700 cubic-bezier(0.4, 0, 0.2, 1) ${idx + 1 <= current ? 'w-full' : 'w-0'
            }`}
        />
      </div>
    ))}
  </div>
);

const BigTitle = ({ children, className = "" }) => (
  <h1 className={`text-4xl md:text-5xl font-black text-text-primary mb-4 tracking-tight animate-slide-right ${className}`}>
    {children}
  </h1>
);

const SubText = ({ children, className = "" }) => (
  <p className={`text-lg text-text-secondary mb-8 leading-relaxed font-medium max-w-md animate-slide-right delay-100 ${className}`}>
    {children}
  </p>
);

const BigOptionButton = ({ selected, onClick, icon: Icon, title, desc, delay = "" }) => (
  <button
    onClick={onClick}
    className={`w-full p-5 rounded-2xl border transition-all duration-300 flex items-center gap-4 group text-left relative overflow-hidden animate-slide-right ${delay}
    ${selected
        ? 'bg-accent text-accent-contrast border-accent shadow-[0_10px_30px_-10px_var(--accent)] scale-[1.02]'
        : 'bg-bg-secondary/40 border-white/10 hover:bg-bg-secondary hover:border-glass-highlight text-text-secondary hover:text-text-primary hover:scale-[1.01]'
      } active:scale-[0.98]`}
  >
    {selected && <div className="absolute inset-0 bg-white/10 animate-pulse" />}
    <div className={`relative p-3 rounded-full transition-all duration-500 ${selected ? 'bg-white/20 rotate-[360deg]' : 'bg-bg-primary text-text-secondary group-hover:text-accent'}`}>
      <Icon size={28} strokeWidth={selected ? 3 : 2} />
    </div>
    <div className="flex-1 relative">
      <div className={`font-bold text-lg transition-colors ${selected ? 'text-white' : 'text-text-primary'}`}>{title}</div>
      {desc && <div className={`text-sm transition-colors ${selected ? 'text-white/80' : 'text-text-muted'} leading-tight mt-0.5`}>{desc}</div>}
    </div>
    {selected && <Check size={24} className="text-white animate-[scale-in_0.3s_cubic-bezier(0.175,0.885,0.32,1.275)]" strokeWidth={3} />}
  </button>
);

const GiantInput = ({ value, onChange, placeholder, unit, autoFocus }) => (
  <div className="relative inline-flex items-baseline justify-center group animate-slide-right delay-200">
    <div className="relative">
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="bg-transparent text-6xl md:text-8xl font-black text-text-primary text-center outline-none w-full max-w-[300px] placeholder:text-text-muted/10 border-b-2 border-transparent focus:border-accent/50 transition-all pb-2 focus:scale-110 duration-300 ease-out"
        style={{ colorScheme: 'dark' }}
      />
      <div className="absolute inset-0 bg-accent/20 blur-3xl opacity-0 transition-opacity duration-500 group-focus-within:opacity-50 -z-10 rounded-full" />
    </div>
    <span className="text-xl md:text-2xl font-bold text-text-secondary ml-2 transition-colors group-focus-within:text-accent">{unit}</span>
  </div>
);

const BottomActionBar = ({ step, totalSteps, handleBack, handleNext, handleComplete, disabled, isLoading, loadingText }) => (
  <div className="fixed bottom-0 left-0 w-full p-6 pb-[calc(var(--safe-bottom)+2rem)] z-50 pointer-events-none flex justify-center">
    <div className="w-full max-w-2xl flex items-center justify-between pointer-events-auto">
      {step > 1 ? (
        <button
          onClick={handleBack}
          className="p-4 rounded-full text-text-secondary hover:text-text-primary hover:bg-white/10 transition-all active:scale-75 backdrop-blur-md bg-black/20"
        >
          <ChevronLeft size={28} />
        </button>
      ) : (
        <div />
      )}

      <button
        onClick={step === totalSteps ? handleComplete : handleNext}
        disabled={disabled || isLoading}
        className="bg-accent text-accent-contrast px-8 py-4 rounded-full font-bold shadow-[0_10px_40px_-10px_var(--accent)] flex items-center gap-3 transition-all hover:scale-110 active:scale-90 disabled:opacity-50 disabled:grayscale disabled:pointer-events-none text-lg hover:shadow-[0_20px_50px_-15px_var(--accent)]"
      >
        {isLoading ? (
          <>
            <Loader2 size={24} className="animate-spin" />
            {loadingText && <span className="text-base font-medium ml-1">{loadingText}</span>}
          </>
        ) : (
          <>
            {step === totalSteps ? 'Empezar' : 'Siguiente'} <ChevronRight size={24} strokeWidth={3} />
          </>
        )}
      </button>
    </div>
  </div>
);

// --- COMPONENTE PRINCIPAL ---

const OnboardingScreen = () => {
  const { updateUserProfile, userProfile } = useAppStore(useShallow(state => ({
    updateUserProfile: state.updateUserProfile,
    userProfile: state.userProfile
  })));
  const { addToast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [direction, setDirection] = useState('right');

  const [step, setStep] = useState(() => {
    const saved = localStorage.getItem('onboarding_step');
    return saved ? parseInt(saved, 10) : 1;
  });

  const [formData, setFormData] = useState(() => {
    const saved = localStorage.getItem('onboarding_data');
    if (saved) return JSON.parse(saved);

    const quizDataString = localStorage.getItem('temp_onboarding_data');
    let prefilled = {};

    if (quizDataString) {
      try {
        const quizData = JSON.parse(quizDataString);
        if (quizData.currentWeight) prefilled.weight = quizData.currentWeight;
        if (quizData.targetWeight) prefilled.targetWeight = quizData.targetWeight;

        if (quizData.goal === 'muscle') prefilled.goal = 'gain';
        else if (quizData.goal === 'hybrid') prefilled.goal = 'recomp';
        else if (quizData.goal === 'lose') prefilled.goal = 'lose';

      } catch (e) {
        console.error("Error parsing quiz data", e);
      }
    }

    return {
      gender: 'male',
      age: '',
      weight: '',
      height: '',
      activityLevel: 1.55,
      goal: 'lose',
      appMode: 'normal',
      cardioDiscipline: 'all',
      ...prefilled
    };
  });

  const totalSteps = 5;

  useEffect(() => {
    localStorage.setItem('onboarding_data', JSON.stringify(formData));
    localStorage.setItem('onboarding_step', step.toString());
  }, [formData, step]);

  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const validateStep = (s) => {
    if (s === 1 && (!formData.age || formData.age < 10 || formData.age > 100)) return addToast('Introduce una edad válida (10-100)', 'warning');
    if (s === 2 && (!formData.height || !formData.weight)) return addToast('Por favor, completa tus medidas', 'warning');
    return true;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setDirection('right');
      setStep(Math.min(step + 1, totalSteps));
    }
  };

  const handleBack = () => {
    setDirection('left');
    setStep(Math.max(step - 1, 1));
  };

  const handleInput = (key, val, mode = 'decimal') => {
    let clean;
    if (mode === 'int') {
      clean = val.replace(/[^0-9]/g, '');
    } else {
      clean = val.replace(',', '.').replace(/[^0-9.]/g, '');
    }
    setFormData(p => ({ ...p, [key]: clean }));
  };

  // --- LÓGICA DE GENERACIÓN DE RUTINA MEJORADA (3 DÍAS) ---
  const handleComplete = async () => {
    setIsLoading(true);

    try {
      setLoadingText('Analizando biotipo...');
      await new Promise(r => setTimeout(r, 800));

      const existingRoutines = useAppStore.getState().routines || [];

      if (existingRoutines.length === 0) {
        try {
          setLoadingText('Diseñando plan de 3 días...');

          // 1. OBTENER LISTA DE EJERCICIOS
          const allExercises = await getExerciseList();

          // 2. SELECCIONAR CONFIGURACIÓN SEGÚN OBJETIVO (O FALLBACK)
          const routinesToCreate = SPLIT_ROUTINES_CONFIG[formData.goal] || SPLIT_ROUTINES_CONFIG.maintain;
          let createdCount = 0;

          // 3. GENERAR LAS 3 RUTINAS SECUENCIALMENTE
          if (allExercises && allExercises.length > 0) {
            for (const routineConfig of routinesToCreate) {
              setLoadingText(`Creando ${routineConfig.name}...`);

              const dayExercises = [];
              const foundIds = new Set();

              routineConfig.keywords.forEach(keyword => {
                const matches = allExercises.filter(ex =>
                  ex.name.toLowerCase().includes(keyword.toLowerCase()) &&
                  !foundIds.has(ex.id)
                );

                if (matches.length > 0) {
                  const match = matches[0];
                  foundIds.add(match.id);
                  dayExercises.push({
                    exercise_id: match.id,
                    name: match.name,
                    sets: routineConfig.sets,
                    reps: routineConfig.reps,
                    weight: 0,
                    rest_seconds: 60
                  });
                }
              });

              if (dayExercises.length > 0) {
                const limitedExercises = dayExercises.slice(0, 7);

                try {
                  await createRoutine({
                    name: routineConfig.name,
                    description: routineConfig.description,
                    folder: 'Plan Inicial',
                    exercises: limitedExercises,
                    is_public: false
                  });
                  createdCount++;
                } catch (routineErr) {
                  if (routineErr?.status === 409) {
                    createdCount++;
                  } else {
                    console.warn('No se pudo crear rutina inicial:', routineErr);
                  }
                }
              }
            }
          }

          if (createdCount > 0) {
            addToast(`¡Plan de entrenamiento de ${createdCount} días generado!`, 'success');
          } else {
            try {
              await createRoutine({
                name: `Plan Base: ${getGoalLabel(formData.goal)}`,
                description: "Rutina inicial. ¡Añade tus ejercicios favoritos!",
                folder: 'Plan Inicial',
                exercises: [],
                is_public: false
              });
              addToast('Rutina base creada. ¡Personalízala ahora!', 'info');
            } catch (fallbackErr) {
              console.warn('No se pudo crear rutina base:', fallbackErr);
            }
          }
        } catch (planErr) {
          console.warn('Error generando plan inicial en onboarding:', planErr);
        }
      }

      // 4. GUARDADO DE PERFIL
      setLoadingText('Finalizando...');

      const currentWeight = parseFloat(formData.weight);
      let safeTargetWeight = currentWeight;
      let safeGoal = formData.goal;

      // Mapeo seguro para backend si no soporta 'recomp'
      if (safeGoal === 'recomp') {
        safeGoal = 'maintain';
      }

      if (safeGoal === 'lose') {
        safeTargetWeight = Math.max(40, currentWeight - 2.5);
      } else if (safeGoal === 'gain') {
        safeTargetWeight = currentWeight + 2.5;
      } else {
        safeTargetWeight = currentWeight;
      }

      safeTargetWeight = Math.round(safeTargetWeight * 10) / 10;

      const cleanProfileData = {
        gender: formData.gender,
        age: parseInt(formData.age, 10),
        weight: currentWeight,
        height: parseInt(formData.height, 10),
        activityLevel: parseFloat(formData.activityLevel),
        activity_level: parseFloat(formData.activityLevel),
        goal: safeGoal,
        targetWeight: safeTargetWeight,
        target_weight: safeTargetWeight
      };

      const result = await updateUserProfile(cleanProfileData);

      if (!result.success) {
        console.error("Error backend:", result.message);
        throw new Error(result.message);
      }

      const updatedUser = useAppStore.getState().userProfile;
      setStoredAppMode(formData.appMode || 'normal', updatedUser);
      setStoredCardioDiscipline(formData.cardioDiscipline || 'all', updatedUser);

      // Limpieza completa al terminar
      localStorage.removeItem('onboarding_data');
      localStorage.removeItem('onboarding_step');
      localStorage.removeItem('temp_onboarding_data');

    } catch (err) {
      console.error("Error en onboarding:", err);
      localStorage.removeItem('onboarding_data');
      localStorage.removeItem('onboarding_step');
      localStorage.removeItem('temp_onboarding_data');
      window.location.href = '/dashboard';
    } finally {
      setIsLoading(false);
      setLoadingText('');
    }
  };

  const activityData = [
    { v: 1.2, t: 'Sedentario', d: 'Poco o nada de ejercicio.', icon: Coffee },
    { v: 1.375, t: 'Ligero', d: 'Ejercicio ligero 1-3 días/semana.', icon: Footprints },
    { v: 1.55, t: 'Moderado', d: 'Ejercicio moderado 3-5 días/semana.', icon: Activity },
    { v: 1.725, t: 'Activo', d: 'Ejercicio fuerte 6-7 días/semana.', icon: Dumbbell },
    { v: 1.9, t: 'Atleta', d: 'Ejercicio muy fuerte o doble sesión.', icon: Trophy },
  ];

  const getGoalLabel = (val) => {
    switch (val) {
      case 'lose': return 'Perder Grasa';
      case 'gain': return 'Ganar Músculo';
      case 'recomp': return 'Recomposición';
      case 'maintain': return 'Mantenimiento';
      default: return '';
    }
  };

  const renderContent = () => {
    switch (step) {
      case 1:
        return (
          <AnimContainer key={1} direction={direction}>
            <div className="flex flex-col items-center text-center">
              {/* Avatar dinámico */}
              <div className="w-24 h-24 mb-6 animate-float relative">
                {userProfile?.profile_picture ? (
                  <img
                    src={userProfile.profile_picture}
                    alt="Profile"
                    className="w-full h-full rounded-full object-cover border-2 border-accent/50 shadow-[0_0_30px_rgba(34,197,94,0.4)]"
                  />
                ) : (
                  <div className="w-full h-full bg-accent/10 rounded-full flex items-center justify-center text-accent shadow-[0_0_30px_rgba(34,197,94,0.2)] border border-accent/20">
                    <Sparkles size={40} className="animate-pulse" />
                  </div>
                )}
              </div>

              <BigTitle>¡Hola, {userProfile?.username || 'Atleta'}!</BigTitle>
              <SubText>Configuremos tu perfil. Tu metabolismo depende de estos datos básicos.</SubText>

              <div className="grid grid-cols-2 gap-4 w-full mb-10 animate-slide-right delay-200">
                {['male', 'female'].map(g => (
                  <button
                    key={g}
                    onClick={() => setFormData({ ...formData, gender: g })}
                    className={`p-6 rounded-3xl border-2 transition-all duration-300 flex flex-col items-center gap-4 group hover:scale-[1.03] active:scale-95 ${formData.gender === g
                      ? 'border-accent bg-accent/10 text-accent shadow-lg shadow-accent/20'
                      : 'border-glass-border bg-bg-secondary/30 text-text-secondary hover:border-glass-highlight hover:bg-bg-secondary'
                      }`}
                  >
                    <div className={`p-4 rounded-full transition-colors ${formData.gender === g ? 'bg-accent text-accent-contrast' : 'bg-bg-primary'}`}>
                      <User size={32} strokeWidth={formData.gender === g ? 3 : 2} />
                    </div>
                    <span className="font-bold text-lg">{g === 'male' ? 'Hombre' : 'Mujer'}</span>
                  </button>
                ))}
              </div>

              <div className="w-full animate-slide-right delay-300">
                <p className="text-text-secondary mb-2 uppercase tracking-widest text-xs font-bold opacity-60">TU EDAD</p>
                <GiantInput
                  value={formData.age}
                  onChange={(e) => handleInput('age', e.target.value, 'int')}
                  placeholder="25"
                  unit="años"
                  autoFocus // Focus en edad, ya que género es clic
                />
              </div>
            </div>
          </AnimContainer>
        );

      case 2:
        return (
          <AnimContainer key={2} direction={direction}>
            <div className="flex flex-col items-center text-center">
              <BigTitle>Tus Medidas</BigTitle>
              <SubText>Necesario para calcular tus macros con precisión milimétrica.</SubText>

              <div className="flex flex-col gap-16 w-full mt-8">
                <div className="animate-slide-right delay-100">
                  <p className="text-accent mb-4 uppercase tracking-widest text-xs font-bold flex items-center justify-center gap-2 bg-accent/10 py-1 px-3 rounded-full w-fit mx-auto"><ArrowUp size={14} /> ALTURA</p>
                  <GiantInput
                    value={formData.height}
                    onChange={(e) => handleInput('height', e.target.value, 'int')}
                    placeholder="175"
                    unit="cm"
                    autoFocus
                  />
                </div>
                <div className="w-full h-px bg-gradient-to-r from-transparent via-glass-border to-transparent" />
                <div className="animate-slide-right delay-200">
                  <p className="text-accent mb-4 uppercase tracking-widest text-xs font-bold flex items-center justify-center gap-2 bg-accent/10 py-1 px-3 rounded-full w-fit mx-auto"><Scale size={14} /> PESO ACTUAL</p>
                  <GiantInput
                    value={formData.weight}
                    onChange={(e) => handleInput('weight', e.target.value, 'decimal')}
                    placeholder="70.5"
                    unit="kg"
                  // No autofocus aquí para no molestar si ya viene relleno del paso anterior
                  />
                </div>
              </div>
            </div>
          </AnimContainer>
        );

      case 3:
        return (
          <AnimContainer key={3} direction={direction}>
            <div className="flex flex-col w-full">
              <BigTitle className="text-center">Nivel de Actividad</BigTitle>
              <SubText className="text-center mx-auto">Tu NEAT (actividad fuera del gym) quema más calorías que el propio entreno. Sé honesto.</SubText>

              <div className="flex flex-col gap-3 w-full pb-24">
                {activityData.map((opt, i) => (
                  <BigOptionButton
                    key={opt.v}
                    selected={formData.activityLevel === opt.v}
                    onClick={() => setFormData({ ...formData, activityLevel: opt.v })}
                    icon={opt.icon}
                    title={opt.t}
                    desc={opt.d}
                    delay={`delay-${(i + 1) * 100}`}
                  />
                ))}
              </div>
            </div>
          </AnimContainer>
        );

      case 4:
        return (
          <AnimContainer key={4} direction={direction}>
            <div className="flex flex-col w-full">
              <BigTitle className="text-center">Tu Objetivo</BigTitle>
              <SubText className="text-center mx-auto">Definiremos tus calorías y macronutrientes basándonos en esta elección.</SubText>

              <div className="flex flex-col gap-4 w-full pb-24">
                <BigOptionButton
                  selected={formData.goal === 'lose'}
                  onClick={() => setFormData({ ...formData, goal: 'lose' })}
                  icon={Flame}
                  title="Perder Grasa"
                  desc="Déficit calórico para definir y bajar peso."
                  delay="delay-100"
                />
                <BigOptionButton
                  selected={formData.goal === 'gain'}
                  onClick={() => setFormData({ ...formData, goal: 'gain' })}
                  icon={Dumbbell}
                  title="Ganar Músculo"
                  desc="Superávit ligero para hipertrofia (volumen)."
                  delay="delay-200"
                />
                <BigOptionButton
                  selected={formData.goal === 'recomp'}
                  onClick={() => setFormData({ ...formData, goal: 'recomp' })}
                  icon={Activity}
                  title="Recomposición"
                  desc="Bajar grasa y subir músculo (mismo peso)."
                  delay="delay-300"
                />
                <BigOptionButton
                  selected={formData.goal === 'maintain'}
                  onClick={() => setFormData({ ...formData, goal: 'maintain' })}
                  icon={Shield}
                  title="Mantenimiento"
                  desc="Mantener peso mejorando rendimiento."
                  delay="delay-400"
                />
              </div>

              <div className="mb-24 bg-bg-secondary/50 rounded-3xl p-4 border border-glass-border">
                <p className="text-xs font-extrabold uppercase tracking-wider text-text-secondary mb-2">
                  Tu enfoque principal (puedes cambiarlo cuando quieras)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'normal', disc: 'all', label: 'Gym / Completa' },
                    { id: 'cardio', disc: 'running', label: 'Runner' },
                    { id: 'cardio', disc: 'cycling', label: 'Ciclista' },
                    { id: 'cardio', disc: 'all', label: 'Cardio & GPS' },
                  ].map((opt) => {
                    const active =
                      opt.id === 'normal'
                        ? formData.appMode !== 'cardio'
                        : formData.appMode === 'cardio' && formData.cardioDiscipline === opt.disc;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          setFormData({ ...formData, appMode: opt.id, cardioDiscipline: opt.disc })
                        }
                        className={`px-3 py-2.5 rounded-2xl text-xs font-bold transition-all border ${
                          active
                            ? 'bg-accent text-accent-contrast border-accent shadow-md'
                            : 'bg-black/5 dark:bg-white/5 text-text-secondary border-transparent hover:text-text-primary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </AnimContainer>
        );

      case 5:
        return (
          <AnimContainer key={5} direction={direction}>
            <div className="flex flex-col items-center w-full text-center">
              <div className="w-28 h-28 bg-gradient-to-br from-accent to-accent/80 rounded-full flex items-center justify-center mb-8 shadow-[0_0_60px_-10px_var(--accent)] animate-float">
                <Check size={56} className="text-white drop-shadow-md" strokeWidth={4} />
              </div>
              <BigTitle>¡Todo Listo!</BigTitle>
              <SubText>Revisa tus datos. Si algo está mal, toca la tarjeta para editarlo rápidamente.</SubText>

              <div className="w-full bg-bg-secondary/40 backdrop-blur-2xl rounded-[2rem] border border-white/15 flex flex-col mb-8 overflow-hidden shadow-[0_0_30px_-5px_rgba(255,255,255,0.08)] animate-slide-right delay-200">

                <button onClick={() => setStep(1)} className="relative flex items-center justify-center p-6 hover:bg-white/5 transition-colors group border-b border-black/20 text-center active:bg-white/10">
                  <div className="flex flex-col items-center transition-transform group-hover:scale-105">
                    <p className="text-text-muted text-[10px] uppercase font-black tracking-[0.2em] mb-1">PERFIL</p>
                    <p className="font-bold text-text-primary text-xl">{formData.gender === 'male' ? 'Hombre' : 'Mujer'}, {formData.age} años</p>
                  </div>
                  <div className="absolute right-6 p-2 rounded-full bg-bg-primary/50 text-accent opacity-50 group-hover:opacity-100 group-hover:scale-110 transition-all shadow-sm">
                    <Edit size={18} />
                  </div>
                </button>

                <button onClick={() => setStep(2)} className="relative flex items-center justify-center p-6 hover:bg-white/5 transition-colors group border-b border-black/20 text-center active:bg-white/10">
                  <div className="flex flex-col items-center transition-transform group-hover:scale-105">
                    <p className="text-text-muted text-[10px] uppercase font-black tracking-[0.2em] mb-1">MEDIDAS</p>
                    <p className="font-bold text-text-primary text-xl">{formData.height} cm  •  {formData.weight} kg</p>
                  </div>
                  <div className="absolute right-6 p-2 rounded-full bg-bg-primary/50 text-accent opacity-50 group-hover:opacity-100 group-hover:scale-110 transition-all shadow-sm">
                    <Edit size={18} />
                  </div>
                </button>

                <button onClick={() => setStep(3)} className="relative flex items-center justify-center p-6 hover:bg-white/5 transition-colors group border-b border-black/20 text-center active:bg-white/10">
                  <div className="flex flex-col items-center transition-transform group-hover:scale-105">
                    <p className="text-text-muted text-[10px] uppercase font-black tracking-[0.2em] mb-1">ACTIVIDAD</p>
                    <p className="font-bold text-text-primary text-xl">{activityData.find(a => a.v === formData.activityLevel)?.t}</p>
                  </div>
                  <div className="absolute right-6 p-2 rounded-full bg-bg-primary/50 text-accent opacity-50 group-hover:opacity-100 group-hover:scale-110 transition-all shadow-sm">
                    <Edit size={18} />
                  </div>
                </button>

                <button onClick={() => setStep(4)} className="relative flex items-center justify-center p-6 hover:bg-white/5 transition-colors group text-center active:bg-white/10">
                  <div className="flex flex-col items-center transition-transform group-hover:scale-105">
                    <p className="text-text-muted text-[10px] uppercase font-black tracking-[0.2em] mb-1">OBJETIVO</p>
                    <div className="flex flex-col items-center">
                      <p className="font-black text-accent text-xl uppercase tracking-tight shadow-accent drop-shadow-sm">{getGoalLabel(formData.goal)}</p>
                      {/* MOSTRAR META DEL ONBOARDING EMOCIONAL SI EXISTE */}
                      {formData.targetWeight && (
                        <span className="text-xs font-bold text-text-secondary mt-1 bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                          Meta: {formData.targetWeight} kg
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="absolute right-6 p-2 rounded-full bg-bg-primary/50 text-accent opacity-50 group-hover:opacity-100 group-hover:scale-110 transition-all shadow-sm">
                    <Edit size={18} />
                  </div>
                </button>

              </div>
            </div>
          </AnimContainer>
        );
      default: return null;
    }
  };

  return (
    <>
      <style>{styles}</style>
      <div className="fixed inset-0 z-[100] bg-bg-primary flex flex-col animate-[fade-in_0.5s_ease-out]">
        <div className="absolute top-0 left-0 w-full h-[70%] bg-gradient-to-b from-accent/5 to-transparent pointer-events-none" />
        <div className="absolute -top-[20%] -right-[20%] w-[600px] h-[600px] bg-accent/15 rounded-full blur-[120px] pointer-events-none animate-pulse" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-blue-500/10 rounded-full blur-[100px] pointer-events-none animate-float delay-1000" />

        <StoryProgress total={totalSteps} current={step} />

        <div className="flex-1 overflow-y-auto overflow-x-hidden w-full relative z-10">
          <div className="min-h-full flex flex-col items-center justify-center px-6 md:px-12 max-w-2xl mx-auto pt-20 md:pt-28 pb-[calc(var(--safe-bottom)+8rem)] md:pb-[10rem]">
            <div className="w-full">
              {renderContent()}
            </div>
          </div>
        </div>

        <BottomActionBar
          step={step}
          totalSteps={totalSteps}
          handleBack={handleBack}
          handleNext={handleNext}
          handleComplete={handleComplete}
          disabled={step === 1 && !formData.age}
          isLoading={isLoading}
          loadingText={loadingText}
        />
      </div>
    </>
  );
};

export default OnboardingScreen;