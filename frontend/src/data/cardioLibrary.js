/* frontend/src/data/cardioLibrary.js */
import {
    FaPersonWalking, FaPersonRunning, FaPersonBiking, FaBicycle, FaPersonSwimming,
    FaPersonHiking, FaFireFlameCurved, FaBox, FaMusic, FaYinYang,
    FaArrowUp, FaBolt, FaDumbbell, FaHeartPulse, FaArrowsLeftRight,
    FaSpa, FaWind, FaChildReaching
} from 'react-icons/fa6';

export const CARDIO_ACTIVITIES = [
    {
        id: 'walking',
        name: 'Caminata Rápida',
        intensity: 'Baja',
        mets: 3.5,
        icon: FaPersonWalking,
        description: 'Ideal para principiantes y recuperación activa.',
        color: 'text-green-500',
        bg: 'bg-green-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'jogging',
        name: 'Trotar (Jogging)',
        intensity: 'Media',
        mets: 7,
        icon: FaPersonRunning,
        description: 'Ritmo suave para ganar resistencia.',
        color: 'text-blue-500',
        bg: 'bg-blue-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'running',
        name: 'Correr (Running)',
        intensity: 'Alta',
        mets: 9.8,
        icon: FaPersonRunning,
        description: 'Alta intensidad para quemar calorías.',
        color: 'text-orange-500',
        bg: 'bg-orange-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'cycling',
        name: 'Ciclismo (Exterior)',
        intensity: 'Media',
        mets: 7.5,
        icon: FaBicycle,
        description: 'Cardio clásico de bajo impacto articular.',
        color: 'text-cyan-500',
        bg: 'bg-cyan-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'spinning',
        name: 'Ciclismo Estático',
        intensity: 'Alta',
        mets: 8.5,
        icon: FaBicycle,
        description: 'Clases de spinning o bici estática.',
        color: 'text-teal-500',
        bg: 'bg-teal-500/10',
        hasGPS: false
    },
    {
        id: 'elliptical',
        name: 'Elíptica',
        intensity: 'Media',
        mets: 5,
        icon: FaPersonBiking,
        description: 'Movimiento completo sin impacto.',
        color: 'text-purple-500',
        bg: 'bg-purple-500/10',
        hasGPS: false
    },
    {
        id: 'rowing',
        name: 'Máquina de Remo',
        intensity: 'Muy Alta',
        mets: 12,
        icon: FaArrowsLeftRight,
        description: 'Trabaja espalda, brazos y piernas.',
        color: 'text-indigo-500',
        bg: 'bg-indigo-500/10',
        hasGPS: false
    },
    {
        id: 'jump_rope',
        name: 'Saltar la Cuerda',
        intensity: 'Alta',
        mets: 11,
        icon: FaArrowUp,
        description: 'Excelente para coordinación y agilidad.',
        color: 'text-pink-500',
        bg: 'bg-pink-500/10',
        hasGPS: false
    },
    {
        id: 'swimming',
        name: 'Natación',
        intensity: 'Alta',
        mets: 8,
        icon: FaPersonSwimming,
        description: 'Ejercicio total de bajo impacto.',
        color: 'text-blue-400',
        bg: 'bg-blue-400/10',
        hasGPS: false
    },
    {
        id: 'stairs',
        name: 'Subir Escaleras',
        intensity: 'Alta',
        mets: 9,
        icon: FaPersonHiking,
        description: 'Potencia de piernas y glúteos.',
        color: 'text-yellow-500',
        bg: 'bg-yellow-500/10',
        hasGPS: false
    },
    {
        id: 'hiking',
        name: 'Senderismo',
        intensity: 'Media',
        mets: 6,
        icon: FaPersonHiking,
        description: 'Caminata en naturaleza con desnivel.',
        color: 'text-emerald-500',
        bg: 'bg-emerald-500/10',
        hasGPS: true // Compatible con GPS
    },
    {
        id: 'hiit',
        name: 'HIIT',
        intensity: 'Máxima',
        mets: 11,
        icon: FaFireFlameCurved,
        description: 'Intervalos de alta intensidad.',
        color: 'text-red-500',
        bg: 'bg-red-500/10',
        hasGPS: false
    },
    {
        id: 'boxing',
        name: 'Boxeo / Kickboxing',
        intensity: 'Alta',
        mets: 10,
        icon: FaBox,
        description: 'Descarga adrenalina y tonifica.',
        color: 'text-red-600',
        bg: 'bg-red-600/10',
        hasGPS: false
    },
    {
        id: 'dance',
        name: 'Baile / Zumba',
        intensity: 'Media',
        mets: 6.5,
        icon: FaMusic,
        description: 'Quema calorías divirtiéndote.',
        color: 'text-fuchsia-500',
        bg: 'bg-fuchsia-500/10',
        hasGPS: false
    },
    {
        id: 'yoga',
        name: 'Yoga (Vinyasa)',
        intensity: 'Baja',
        mets: 3,
        icon: FaYinYang,
        description: 'Flexibilidad y fuerza isométrica.',
        color: 'text-violet-500',
        bg: 'bg-violet-500/10',
        hasGPS: false
    },
    {
        id: 'burpees',
        name: 'Burpees',
        intensity: 'Máxima',
        mets: 11,
        icon: FaBolt,
        description: 'El ejercicio metabólico definitivo.',
        color: 'text-yellow-600',
        bg: 'bg-yellow-600/10',
        hasGPS: false
    },
    {
        id: 'jumping_jacks',
        name: 'Jumping Jacks',
        intensity: 'Media',
        mets: 8,
        icon: FaHeartPulse,
        description: 'Clásico para elevar pulsaciones.',
        color: 'text-lime-500',
        bg: 'bg-lime-500/10',
        hasGPS: false
    },
    {
        id: 'mountain_climbers',
        name: 'Escaladores',
        intensity: 'Alta',
        mets: 9,
        icon: FaDumbbell,
        description: 'Core y cardio en el suelo.',
        color: 'text-stone-400',
        bg: 'bg-stone-400/10',
        hasGPS: false
    },
    {
        id: 'pilates',
        name: 'Pilates',
        intensity: 'Baja',
        mets: 3.8,
        icon: FaSpa,
        description: 'Control corporal, core y estabilidad postural.',
        color: 'text-rose-400',
        bg: 'bg-rose-400/10',
        hasGPS: false
    },
    {
        id: 'mobility',
        name: 'Movilidad y Estiramientos',
        intensity: 'Baja',
        mets: 2.5,
        icon: FaChildReaching,
        description: 'Rango articular, soltura y descarga muscular.',
        color: 'text-teal-400',
        bg: 'bg-teal-400/10',
        hasGPS: false
    },
    {
        id: 'breathwork',
        name: 'Respiración Consciente',
        intensity: 'Baja',
        mets: 1.5,
        icon: FaWind,
        description: 'Calma mental, recuperación y control del estrés.',
        color: 'text-sky-400',
        bg: 'bg-sky-400/10',
        hasGPS: false
    }
];
