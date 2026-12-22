/* frontend/src/pages/Social.jsx */
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
    Users, UserPlus, Trophy, Search, UserX, Check, X, Medal,
    ChevronRight, ChevronLeft, Plus, Camera, Image as ImageIcon,
    Globe, Zap, ShieldAlert, Clock, Lock, Video as VideoIcon,
    Settings, Shield, PlusCircle, Hash, Copy, ArrowLeft, LogOut, Trash2,
    Activity, Crop, Flame, Maximize2, Minimize2
} from 'lucide-react';
const Cropper = React.lazy(() => import('react-easy-crop'));
import { Capacitor } from '@capacitor/core';
import { Camera as CapCamera } from '@capacitor/camera';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../hooks/useToast';
import { Button } from 'glisse';
import GlassCard from '../components/GlassCard';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
import LiquidGlassBackButton, { LiquidGlassCloseButton } from '../components/LiquidGlassBackButton';
import Spinner from '../components/Spinner';
import ModalPortal from '../components/ModalPortal';
import ConfirmationModal from '../components/ConfirmationModal';
import UserAvatar from '../components/UserAvatar';
const StoryViewer = React.lazy(() => import('../components/StoryViewer'));
import socialService from '../services/socialService';
import Feed from '../components/Feed';
import ViewErrorBoundary from '../components/ViewErrorBoundary';
const PermissionModal = React.lazy(() => import('../components/PermissionModal'));
const SocialTourGuide = React.lazy(() => import('../components/SocialTourGuide'));
import LevelBadge from '../components/LevelBadge';
import {
    STORY_TARGET_WIDTH,
    STORY_TARGET_HEIGHT,
    isVideoFile,
    isPotentialHDRImageFile,
    prepareStoryImageFile,
    captureVideoAmbientBackdrop
} from '../utils/storyMedia';

// --- CONFIGURACIÓN DE PUERTO (Backend default 3001) ---
const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
const SERVER_URL = API_URL.replace('/api', '');

// Helper para corregir URLs de imágenes (Avatar)
const getFullImageUrl = (path) => {
    if (!path) return null;
    if (path.startsWith('http')) return path;
    if (path.startsWith('blob:')) return path;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${SERVER_URL}${cleanPath}`;
};

// --- Subcomponente: Banner de Estado de Privacidad ---
const PrivacyBanner = ({ privacy, onNavigate }) => {
    const isPublic = privacy === 'public';

    return (
        <GlassCard id="social-privacy-banner"
            className={`glass max-w-3xl mx-auto w-full mb-8 rounded-[32px] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-5 border-none transition-all duration-300 hover:shadow-xl ${isPublic ? 'ring-1 ring-accent/30 bg-accent/5' : 'ring-1 ring-black/5 dark:ring-white/10 bg-black/5 dark:bg-white/5'}`}
        >
            <div className={`p-4 rounded-[24px] text-accent-contrast shrink-0 shadow-lg ${isPublic ? 'bg-accent shadow-accent/30' : 'bg-gray-500 shadow-gray-500/30'}`}>
                {isPublic ? <Globe size={28} /> : <Lock size={28} />}
            </div>

            <div className="flex-1 min-w-0">
                <h4 className={`text-lg font-bold mb-2 ${isPublic ? 'text-accent' : 'text-text-primary'}`}>
                    {isPublic ? 'Tu perfil es Público' : 'Tu perfil es Privado'}
                </h4>

                <div className="text-xs sm:text-sm text-text-secondary leading-relaxed mb-4 space-y-1.5 font-medium">
                    {isPublic ? (
                        <>
                            <p>Actualmente <strong>todo el mundo puede ver tu perfil</strong> y estadísticas.</p>
                            <p className="flex items-center gap-1.5 opacity-90">
                                <Check size={14} className="text-accent shrink-0" />
                                <span>Apareces en el <strong>Muro Global, Mi Gimnasio, Ranking</strong> y búsquedas.</span>
                            </p>
                        </>
                    ) : (
                        <>
                            <p>Actualmente <strong>solo tus amigos</strong> pueden ver tu actividad.</p>
                            <p className="flex items-center gap-1.5 opacity-90">
                                <X size={14} className="text-red-500 shrink-0" />
                                <span><strong>No apareces</strong> en el Muro Global, Ranking ni en búsquedas.</span>
                            </p>
                        </>
                    )}
                </div>

                <button
                    onClick={onNavigate}
                    className="text-sm font-bold bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-primary px-5 py-2.5 rounded-full transition-colors flex items-center gap-2 w-fit"
                >
                    <Settings size={16} />
                    Cambiar configuración
                </button>
            </div>
        </GlassCard>
    );
};

// --- Subcomponente: Burbuja de Historia ---
const StoryBubble = ({ user, isMe, hasStories, hasUnseen, onClick, onAdd }) => {
    return (
        <div className="flex flex-col items-center gap-1.5 min-w-[80px] cursor-pointer group relative">
            <div
                className={`
                    relative rounded-full transition-all duration-300 p-1
                    ${hasStories
                        ? (hasUnseen
                            ? 'ring-2 ring-accent shadow-lg shadow-accent/40 animate-pulse-slow bg-bg-primary'
                            : 'ring-2 ring-black/10 dark:ring-white/20 bg-bg-primary'
                        )
                        : 'ring-2 ring-transparent bg-transparent'
                    }
                `}
                onClick={onClick}
            >
                <div className={`p-0.5 ${hasStories ? 'bg-bg-primary' : 'bg-transparent'} rounded-full relative z-10`}>
                    <UserAvatar
                        user={{
                            ...user,
                            profile_image_url: user.profile_image_url || user.avatar
                        }}
                        size={16}
                        className="w-16 h-16 sm:w-[72px] sm:h-[72px] transition-transform duration-300 group-hover:scale-105"
                    />
                </div>

                {!isMe && hasStories && hasUnseen && (
                    <span className="absolute -top-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-accent text-accent-contrast text-[8px] font-black uppercase tracking-wider shadow-md z-20 pointer-events-none">
                        Nueva
                    </span>
                )}

                {isMe && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onAdd();
                        }}
                        className="absolute bottom-0.5 right-0.5 bg-[var(--color-accent)] text-accent-contrast rounded-full p-[5px] sm:p-1.5 border-[3px] border-bg-primary hover:scale-110 transition-all duration-300 z-20 bg-gradient-to-br from-white/25 to-transparent backdrop-blur-[12px] shadow-[0_4px_15px_var(--color-accent-transparent),inset_0_2px_2px_rgba(255,255,255,0.4)] hover:brightness-110 hover:shadow-[0_8px_20px_var(--color-accent-transparent),inset_0_2px_2px_rgba(255,255,255,0.5)]"
                    >
                        <Plus size={12} strokeWidth={3} className="text-accent-contrast" />
                    </button>
                )}
            </div>
            <span className={`text-[11px] sm:text-xs font-bold truncate w-20 text-center transition-colors ${hasUnseen ? 'text-text-primary' : 'text-text-secondary group-hover:text-text-primary'}`}>
                {isMe ? 'Tu historia' : (user.username || 'Usuario').split(' ')[0]}
            </span>
        </div>
    );
};
// --- Subcomponente: Modal de Aviso Legal ---
const StoryTermsModal = ({ onAccept, onReject }) => {
    return (
        <ModalPortal>
            <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4 pt-[calc(var(--safe-top,env(safe-area-inset-top,0px))+16px)] animate-[fade-in_0.2s_ease-out]" onClick={onReject}>
                <GlassCard className="glass w-full max-w-md p-0 mt-auto sm:mt-0 relative z-10 animate-[slide-up_0.3s_ease-out] rounded-t-[32px] sm:rounded-[32px] rounded-b-none sm:rounded-b-[32px] shadow-2xl border-none ring-1 ring-black/5 dark:ring-white/10 flex flex-col max-h-[calc(100vh-var(--safe-top,env(safe-area-inset-top,0px))-16px)] sm:max-h-[90vh] bg-bg-primary overflow-hidden" onClick={(e) => e.stopPropagation()}>
                    
                    <div className="w-12 h-1.5 bg-black/10 dark:bg-white/20 rounded-full mx-auto mt-4 sm:hidden shrink-0" />

                    <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col px-6 sm:px-8 pt-6 sm:pt-8 pb-[calc(2rem+var(--safe-bottom))] sm:pb-8">
                        <div className="text-center my-auto">
                            <div className="w-20 h-20 bg-accent/10 rounded-[24px] flex items-center justify-center mx-auto mb-6 text-accent ring-2 ring-accent/30">
                                <ShieldAlert size={36} strokeWidth={1.5} />
                            </div>

                            <h3 className="text-2xl font-bold text-text-primary mb-3">Historias Efímeras</h3>
                            <p className="text-sm text-text-secondary mb-8 leading-relaxed font-medium">
                                Antes de subir tu primera historia, debes conocer cómo funciona este espacio en nuestra comunidad.
                            </p>

                            <div className="space-y-4 text-left mb-8">
                                <div className="flex gap-4 items-start p-4 bg-black/5 dark:bg-white/5 rounded-[20px]">
                                    <Clock className="text-blue-500 mt-0.5 shrink-0" size={20} />
                                    <div>
                                        <h4 className="text-sm font-bold text-text-primary">Duración Limitada</h4>
                                        <p className="text-[11px] sm:text-xs text-text-secondary mt-1 font-medium">
                                            Todo el contenido (fotos y vídeos) se elimina automáticamente de nuestros servidores tras <strong>24 horas</strong>.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex gap-4 items-start p-4 bg-black/5 dark:bg-white/5 rounded-[20px]">
                                    <Shield className="text-accent mt-0.5 shrink-0" size={20} />
                                    <div>
                                        <h4 className="text-sm font-bold text-text-primary">Privacidad</h4>
                                        <p className="text-[11px] sm:text-xs text-text-secondary mt-1 font-medium">
                                            Puedes elegir si compartir tu historia con <strong>todos los usuarios</strong> o solo con <strong>tus amigos</strong>.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex gap-4 items-start p-4 bg-black/5 dark:bg-white/5 rounded-[20px]">
                                    <Lock className="text-purple-500 mt-0.5 shrink-0" size={20} />
                                    <div>
                                        <h4 className="text-sm font-bold text-text-primary">Responsabilidad</h4>
                                        <p className="text-[11px] sm:text-xs text-text-secondary mt-1 font-medium">
                                            No subas contenido ofensivo o ilegal. Nos reservamos el derecho de moderación.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-col gap-3 mt-auto">
                                <button
                                    onClick={onAccept}
                                    className="w-full py-4 rounded-[20px] font-bold bg-accent text-accent-contrast shadow-lg shadow-accent/20 hover:scale-[1.02] active:scale-95 transition-all text-sm sm:text-base"
                                >
                                    Aceptar y Continuar
                                </button>
                                <button
                                    onClick={onReject}
                                    className="w-full py-4 rounded-[20px] font-bold text-text-secondary hover:bg-black/5 dark:hover:bg-white/5 transition-colors text-sm sm:text-base"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </div>
                    </div>
                </GlassCard>
            </div>
        </ModalPortal>
    );
};

/// Helper para extraer la imagen recortada en formato 9:16 vertical sin bordes negros
const getCroppedImg = async (imageSrc, pixelCrop) => {
    if (!pixelCrop) throw new Error('Area de recorte no definida');

    const image = new Image();
    if (/^https?:/i.test(imageSrc)) {
        image.crossOrigin = 'anonymous';
    }
    image.src = imageSrc;
    await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
    });

    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;

    // Asegurar que las coordenadas y dimensiones de recorte se mantengan estrictamente
    // dentro de los limites reales de la imagen, evitando desfases o margenes vacios/negros
    const cropX = Math.max(0, Math.min(Math.round(pixelCrop.x), naturalWidth - 1));
    const cropY = Math.max(0, Math.min(Math.round(pixelCrop.y), naturalHeight - 1));
    const cropWidth = Math.max(1, Math.min(Math.round(pixelCrop.width), naturalWidth - cropX));
    const cropHeight = Math.max(1, Math.min(Math.round(pixelCrop.height), naturalHeight - cropY));

    // Escalamos al máximo móvil 1080x1920 para que la subida y el renderizado sean ágiles
    const scale = Math.min(1, STORY_TARGET_WIDTH / cropWidth, STORY_TARGET_HEIGHT / cropHeight);
    const outWidth = Math.max(1, Math.round(cropWidth * scale));
    const outHeight = Math.max(1, Math.round(cropHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext('2d');

    if (!ctx) throw new Error('No se pudo inicializar el contexto del lienzo');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(
        image,
        cropX, cropY, cropWidth, cropHeight,
        0, 0, outWidth, outHeight
    );

    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob) {
                resolve(new File([blob], 'story.jpg', { type: 'image/jpeg' }));
            } else {
                reject(new Error('Error al recortar la imagen'));
            }
        }, 'image/jpeg', 0.9);
    });
};

// --- Subcomponente: Modal de Recorte y Ajuste de Historia (9:16) ---
const StoryCropModal = ({ imageSrc, onComplete, onCancel }) => {
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [minZoom, setMinZoom] = useState(1);
    const [mediaAspect, setMediaAspect] = useState(null);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

    const onCropCompleteCallback = (croppedArea, pixels) => {
        setCroppedAreaPixels(pixels);
    };

    const updateMediaDimensions = (nw, nh) => {
        if (!nw || !nh) return;
        const aspect = nw / nh;
        setMediaAspect(aspect);
        const targetAspect = 9 / 16;
        // Si la imagen es mas estrecha que 9:16, calculamos el zoom minimo para que el ancho
        // cubra completamente el marco 9:16 sin dejar franjas negras a los lados al desplazarla
        if (aspect < targetAspect) {
            const requiredMinZoom = Math.max(1, targetAspect / aspect);
            setMinZoom(requiredMinZoom);
            setZoom((prev) => Math.max(prev, requiredMinZoom));
        } else {
            setMinZoom(1);
        }
    };

    const handleMediaLoaded = (mediaSize) => {
        const nw = mediaSize?.naturalWidth || mediaSize?.width;
        const nh = mediaSize?.naturalHeight || mediaSize?.height;
        updateMediaDimensions(nw, nh);
    };

    useEffect(() => {
        if (!imageSrc) return;
        const img = new Image();
        img.src = imageSrc;
        img.onload = () => {
            updateMediaDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
        };
    }, [imageSrc]);

    const maxZoomCalculated = Math.max(minZoom * 3, 3);

    return createPortal(
        <div 
            className="fixed inset-0 z-[200] bg-black flex flex-col animate-[fade-in_0.2s_ease-out]"
            onClick={(e) => e.stopPropagation()}
        >
            {/* Header */}
            <div className="p-4 px-6 pt-[calc(1rem+var(--safe-top,env(safe-area-inset-top,0px)))] flex items-center justify-between text-white z-10 shrink-0 bg-gradient-to-b from-black/80 to-transparent">
                <LiquidGlassCloseButton
                    onClick={onCancel}
                    tone="dark"
                    className="-ml-2"
                />
                <span className="font-bold text-base tracking-wide">Ajustar Encuadre (9:16)</span>
                <div className="w-8" />
            </div>

            {/* Cropper Container */}
            <div className="relative flex-1 bg-black overflow-hidden">
                <React.Suspense fallback={<div className="w-full h-full flex items-center justify-center text-white"><Spinner size={32} /></div>}>
                    <Cropper
                        image={imageSrc}
                        crop={crop}
                        zoom={zoom}
                        aspect={9 / 16}
                        cropShape="rect"
                        showGrid={true}
                        restrictPosition={true}
                        roundCropAreaPixels={true}
                        objectFit={mediaAspect && mediaAspect < 9 / 16 ? 'horizontal-cover' : 'cover'}
                        minZoom={minZoom}
                        maxZoom={maxZoomCalculated}
                        zoomWithScroll={true}
                        onCropChange={setCrop}
                        onCropComplete={onCropCompleteCallback}
                        onCropAreaChange={onCropCompleteCallback}
                        onZoomChange={setZoom}
                        onMediaLoaded={handleMediaLoaded}
                    />
                </React.Suspense>
            </div>

            {/* Controles y Botones de accion */}
            <div 
                className="bg-bg-primary/95 dark:bg-[#121214]/95 backdrop-blur-xl border-t border-black/5 dark:border-white/10 p-5 pb-8 flex flex-col gap-4 z-10 shrink-0"
                style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom,env(safe-area-inset-bottom,0px)))' }}
            >
                <div className="flex items-center gap-4 max-w-xs mx-auto w-full px-2">
                    <span className="text-xs text-text-secondary font-bold shrink-0">Zoom</span>
                    <input
                        type="range"
                        min={minZoom}
                        max={maxZoomCalculated}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full accent-accent h-1.5 bg-black/10 dark:bg-white/10 rounded-lg cursor-pointer"
                    />
                </div>

                <div className="flex justify-between items-center gap-3 max-w-md mx-auto w-full">
                    <button 
                        type="button" 
                        onClick={onCancel} 
                        className="flex-1 py-3.5 rounded-[18px] text-text-secondary font-bold hover:bg-black/5 dark:hover:bg-white/5 transition-colors active:scale-95 text-sm"
                    >
                        Cancelar
                    </button>
                    <button 
                        type="button" 
                        onClick={() => croppedAreaPixels && onComplete(croppedAreaPixels)} 
                        disabled={!croppedAreaPixels}
                        className="flex-1 py-3.5 rounded-[18px] bg-accent text-accent-contrast font-bold hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-accent/20 text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Crop size={16} />
                        Aplicar Encuadre
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// --- Subcomponente: Modal de Subida de Historia ---
const UploadStoryModal = ({ onClose, onUpload, isUploading }) => {
    const [file, setFile] = useState(null);
    const [originalFile, setOriginalFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [rawImageSrc, setRawImageSrc] = useState(null);
    const [isCropping, setIsCropping] = useState(false);
    const [isPreparing, setIsPreparing] = useState(false);
    const [fitMode, setFitMode] = useState('cover'); // 'cover' | 'contain' | 'hdr-raw' | 'server-fallback' | 'original'
    const [canPreviewImage, setCanPreviewImage] = useState(true);
    const [videoIsWide, setVideoIsWide] = useState(false);
    const [videoAmbientBg, setVideoAmbientBg] = useState(null);
    const [uploadHintError, setUploadHintError] = useState('');
    const [privacy, setPrivacy] = useState('friends');
    const [canUseHDR, setCanUseHDR] = useState(false);
    const [isHDR, setIsHDR] = useState(false);
    const [showPermissionModal, setShowPermissionModal] = useState(false);

    const galleryInputRef = useRef(null);
    const cameraPhotoInputRef = useRef(null);
    const cameraVideoInputRef = useRef(null);
    const previewVideoRef = useRef(null);
    const previewUrlRef = useRef(null);
    const rawImageUrlRef = useRef(null);

    const replacePreviewUrl = (nextUrl) => {
        if (previewUrlRef.current && previewUrlRef.current.startsWith('blob:') && previewUrlRef.current !== nextUrl) {
            URL.revokeObjectURL(previewUrlRef.current);
        }
        previewUrlRef.current = nextUrl;
        setPreview(nextUrl);
    };

    const replaceRawImageUrl = (nextUrl) => {
        if (rawImageUrlRef.current && rawImageUrlRef.current.startsWith('blob:') && rawImageUrlRef.current !== nextUrl) {
            URL.revokeObjectURL(rawImageUrlRef.current);
        }
        rawImageUrlRef.current = nextUrl;
        setRawImageSrc(nextUrl);
    };

    const resetSelectedMedia = () => {
        setFile(null);
        setOriginalFile(null);
        setFitMode('cover');
        setCanPreviewImage(true);
        setVideoIsWide(false);
        setVideoAmbientBg(null);
        setUploadHintError('');
        setIsPreparing(false);
        replacePreviewUrl(null);
        replaceRawImageUrl(null);
        setCanUseHDR(false);
        setIsHDR(false);
    };

    const applyPreparedImage = async (source, fileName, mode = 'auto', hdrActive = false) => {
        setIsPreparing(true);
        try {
            const prepared = await prepareStoryImageFile(source, {
                mode,
                isHDR: hdrActive,
                fileName,
            });
            setFile(prepared.file);
            setFitMode(prepared.fitMode);
            setCanPreviewImage(prepared.canPreviewInBrowser !== false);
            replacePreviewUrl(
                prepared.canPreviewInBrowser !== false ? URL.createObjectURL(prepared.file) : null
            );
        } finally {
            setIsPreparing(false);
        }
    };

    const handleFileChange = async (e) => {
        const selected = e.target.files?.[0];
        if (!selected) return;

        setUploadHintError('');
        setVideoIsWide(false);
        setVideoAmbientBg(null);

        if (isVideoFile(selected)) {
            setIsPreparing(true);
            const videoUrl = URL.createObjectURL(selected);
            const videoElement = document.createElement('video');
            videoElement.preload = 'metadata';
            videoElement.onloadedmetadata = () => {
                if (videoElement.duration > 15) {
                    URL.revokeObjectURL(videoUrl);
                    setIsPreparing(false);
                    setUploadHintError('El vídeo no puede durar más de 15 segundos.');
                    e.target.value = '';
                    return;
                }
                const vw = videoElement.videoWidth || 0;
                const vh = videoElement.videoHeight || 0;
                setVideoIsWide(Boolean(vw && vh && vw / vh > 0.68));
                replaceRawImageUrl(null);
                replacePreviewUrl(videoUrl);
                setOriginalFile(selected);
                setFile(selected);
                setFitMode('video');
                setCanPreviewImage(true);
                setCanUseHDR(false);
                setIsHDR(false);
                setIsPreparing(false);
            };
            videoElement.onerror = () => {
                URL.revokeObjectURL(videoUrl);
                setIsPreparing(false);
                setUploadHintError('No se pudo leer este vídeo. Prueba con MP4, MOV o WebM.');
            };
            videoElement.src = videoUrl;
            return;
        }

        // Imagen: preparar automáticamente en formato móvil 9:16 sin obligar al usuario a recortar
        setIsPreparing(true);
        const potentialHDR = isPotentialHDRImageFile(selected);
        setCanUseHDR(potentialHDR);
        setIsHDR(potentialHDR);
        setOriginalFile(selected);

        const objectUrl = URL.createObjectURL(selected);
        replaceRawImageUrl(objectUrl);

        await applyPreparedImage(selected, selected.name, 'auto', potentialHDR);
    };

    const handleToggleFitMode = async () => {
        if (!rawImageSrc && !originalFile) return;
        const nextMode = fitMode === 'contain' ? 'cover' : 'contain';
        await applyPreparedImage(
            rawImageSrc || originalFile,
            originalFile?.name || file?.name || 'story.jpg',
            nextMode,
            false
        );
        if (isHDR) setIsHDR(false);
    };

    const handleCropComplete = async (croppedAreaPixels) => {
        try {
            if (!rawImageSrc) return;
            const croppedFile = await getCroppedImg(rawImageSrc, croppedAreaPixels);
            setFile(croppedFile);
            setFitMode('cover');
            setCanPreviewImage(true);
            replacePreviewUrl(URL.createObjectURL(croppedFile));
            setIsCropping(false);
        } catch (error) {
            console.error('Error al recortar la imagen de historia:', error);
            setIsCropping(false);
        }
    };

    const handleCropCancel = () => {
        setIsCropping(false);
    };

    useEffect(() => {
        return () => {
            if (previewUrlRef.current && previewUrlRef.current.startsWith('blob:')) {
                URL.revokeObjectURL(previewUrlRef.current);
            }
            if (rawImageUrlRef.current && rawImageUrlRef.current.startsWith('blob:')) {
                URL.revokeObjectURL(rawImageUrlRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (preview && isVideoFile(file) && previewVideoRef.current) {
            const vid = previewVideoRef.current;
            vid.muted = true;
            vid.currentTime = 0.1;
            vid.load();
        }
    }, [preview, file]);

    const handleVideoLoad = (e) => {
        const video = e.target;
        if (video.currentTime < 0.1) video.currentTime = 0.1;

        if (video.videoWidth && video.videoHeight) {
            setVideoIsWide(video.videoWidth / video.videoHeight > 0.68);
        }

        if (video.colorSpace) {
            const { transfer, primaries } = video.colorSpace;
            const isHDRSpace = ['smpte2084', 'hlg', 'bt2020'].includes(transfer) || primaries === 'bt2020';
            if (isHDRSpace) {
                setCanUseHDR(true);
                setIsHDR(true);
            }
        }
    };

    const handleVideoFrameReady = (e) => {
        if (videoIsWide && !videoAmbientBg) {
            const backdrop = captureVideoAmbientBackdrop(e.target);
            if (backdrop) setVideoAmbientBg(backdrop);
        }
    };

    const handleSubmit = () => {
        if (file && !isPreparing) onUpload(file, privacy, isHDR);
    };

    const toggleHDR = async () => {
        if (!canUseHDR) return;
        const nextHDR = !isHDR;
        setIsHDR(nextHDR);
        if (originalFile && !isVideoFile(originalFile)) {
            await applyPreparedImage(originalFile, originalFile.name, 'auto', nextHDR);
        }
    };

    const onInputClick = async (e, type) => {
        e.target.value = null;

        if (Capacitor.isNativePlatform()) {
            try {
                const status = await CapCamera.checkPermissions();
                const targetPerm = (type === 'camera' || type === 'video') ? status.camera : status.photos;

                if (targetPerm === 'denied') {
                    e.preventDefault();
                    setShowPermissionModal(true);
                } else if (targetPerm === 'prompt' || targetPerm === 'prompt-with-rationale') {
                    e.preventDefault(); 
                    const request = await CapCamera.requestPermissions();
                    const newPerm = (type === 'camera' || type === 'video') ? request.camera : request.photos;
                    
                    if (newPerm === 'denied') {
                        setShowPermissionModal(true);
                    } else if (newPerm === 'granted' || newPerm === 'limited') {
                        setTimeout(() => {
                            if (type === 'camera') cameraPhotoInputRef.current?.click();
                            if (type === 'video') cameraVideoInputRef.current?.click();
                            if (type === 'gallery') galleryInputRef.current?.click();
                        }, 100);
                    }
                }
            } catch (error) {
                console.warn('Error al gestionar permisos:', error);
            }
        }
    };

    return (
        <>
            <ModalPortal>
                {isPreparing || file ? (
                    <div
                        className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center pt-[var(--safe-top,env(safe-area-inset-top,0px))] pb-[var(--safe-bottom,env(safe-area-inset-bottom,0px))] md:p-4 animate-[fade-in_0.2s_ease-out]"
                        onClick={onClose}
                    >
                        <div
                            className="relative w-full flex-1 md:flex-none md:w-[420px] md:h-[85vh] md:max-h-[880px] max-w-[460px] flex flex-col gap-3 px-2 sm:px-0 py-2"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Marco 9:16 estilo Instagram respetando notch superior e inferior */}
                            <div className="relative flex-1 min-h-0 w-full bg-[#0b0d12] rounded-[24px] overflow-hidden ring-1 ring-white/10 shadow-2xl flex items-center justify-center">
                                {/* Barra superior flotante sobre la historia */}
                                <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-2 p-3.5 bg-gradient-to-b from-black/70 via-black/30 to-transparent">
                                    <button
                                        type="button"
                                        onClick={resetSelectedMedia}
                                        disabled={isUploading}
                                        className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/75 transition-all active:scale-95 disabled:opacity-50"
                                        title="Elegir otro archivo"
                                        aria-label="Elegir otro archivo"
                                    >
                                        <ChevronLeft size={22} />
                                    </button>

                                    <div className="flex items-center gap-2">
                                        {isHDR && (
                                            <span className="px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md text-white text-xs font-bold flex items-center gap-1">
                                                <Zap size={13} className="fill-current text-accent" /> HDR
                                            </span>
                                        )}

                                        {!isPreparing && !isVideoFile(file) && rawImageSrc && canPreviewImage && fitMode !== 'original' && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={handleToggleFitMode}
                                                    disabled={isUploading}
                                                    className="px-3 py-1.5 bg-black/55 backdrop-blur-md text-white text-xs font-bold rounded-full hover:bg-black/80 transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
                                                    title={fitMode === 'contain' ? 'Rellenar toda la pantalla' : 'Encajar foto completa sin recortar'}
                                                >
                                                    {fitMode === 'contain' ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
                                                    <span>{fitMode === 'contain' ? 'Rellenar' : 'Encajar'}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setIsCropping(true)}
                                                    disabled={isUploading}
                                                    className="px-3 py-1.5 bg-black/55 backdrop-blur-md text-white text-xs font-bold rounded-full hover:bg-black/80 transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
                                                >
                                                    <Crop size={13} /> Recortar
                                                </button>
                                            </>
                                        )}

                                        <LiquidGlassCloseButton
                                            onClick={onClose}
                                            disabled={isUploading}
                                            tone="dark"
                                            size="lg"
                                        />
                                    </div>
                                </div>

                                {/* Contenido visual / Preview */}
                                {isPreparing ? (
                                    <div className="flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
                                        <Spinner size={36} />
                                        <p className="text-sm font-bold">Preparando vista móvil...</p>
                                        <p className="text-xs text-white/60">Adaptando automáticamente a formato 9:16</p>
                                    </div>
                                ) : isVideoFile(file) ? (
                                    <>
                                        {videoIsWide && videoAmbientBg && (
                                            <img
                                                src={videoAmbientBg}
                                                alt=""
                                                aria-hidden="true"
                                                className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-65 brightness-75 pointer-events-none"
                                            />
                                        )}
                                        <video
                                            ref={previewVideoRef}
                                            src={preview}
                                            onLoadedMetadata={handleVideoLoad}
                                            onLoadedData={handleVideoFrameReady}
                                            className={`relative z-10 w-full h-full ${videoIsWide ? 'object-contain' : 'object-cover'}`}
                                            controls
                                            playsInline
                                        />
                                    </>
                                ) : canPreviewImage && preview ? (
                                    <>
                                        <img
                                            src={preview}
                                            alt=""
                                            aria-hidden="true"
                                            className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-60 brightness-75 pointer-events-none"
                                        />
                                        <img
                                            src={preview}
                                            alt="Vista previa de historia"
                                            onError={() => setCanPreviewImage(false)}
                                            className="relative z-10 w-full h-full object-contain"
                                        />
                                    </>
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center text-white/90 bg-gradient-to-b from-slate-900 to-black">
                                        <div className="w-14 h-14 rounded-2xl bg-accent/20 text-accent flex items-center justify-center">
                                            <ImageIcon size={28} />
                                        </div>
                                        <p className="text-sm font-bold">Imagen {isHDR ? 'HDR' : ''} lista para subir</p>
                                        <p className="text-xs text-white/60">
                                            Se adaptará automáticamente a formato vertical 9:16 al publicarse.
                                        </p>
                                    </div>
                                )}

                                {/* Overlay claro de subida en progreso */}
                                {isUploading && (
                                    <div className="absolute inset-0 z-40 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white">
                                        <Spinner size={36} />
                                        <p className="text-sm font-bold tracking-wide">Subiendo historia...</p>
                                    </div>
                                )}
                            </div>

                            {/* Barra inferior de privacidad y publicar (siempre dentro del safe-area inferior) */}
                            <div className="shrink-0 flex flex-col gap-2.5 px-1">
                                <div className="flex gap-2 w-full">
                                    <button
                                        type="button"
                                        onClick={() => setPrivacy('friends')}
                                        disabled={isUploading}
                                        className={`flex-1 py-2.5 px-3 rounded-2xl flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition-all ring-1 ${
                                            privacy === 'friends'
                                                ? 'bg-accent text-accent-contrast ring-accent shadow-lg shadow-accent/25'
                                                : 'bg-white/10 text-white/80 ring-white/10 hover:bg-white/15'
                                        }`}
                                    >
                                        <Users size={16} /><span>Amigos</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setPrivacy('public')}
                                        disabled={isUploading}
                                        className={`flex-1 py-2.5 px-3 rounded-2xl flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition-all ring-1 ${
                                            privacy === 'public'
                                                ? 'bg-accent text-accent-contrast ring-accent shadow-lg shadow-accent/25'
                                                : 'bg-white/10 text-white/80 ring-white/10 hover:bg-white/15'
                                        }`}
                                    >
                                        <Globe size={16} /><span>Público</span>
                                    </button>

                                    {canUseHDR && (
                                        <button
                                            type="button"
                                            onClick={toggleHDR}
                                            disabled={isUploading || isPreparing}
                                            className={`px-3.5 py-2.5 rounded-2xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold transition-all ring-1 ${
                                                isHDR
                                                    ? 'bg-accent text-accent-contrast ring-accent shadow-lg shadow-accent/25'
                                                    : 'bg-white/10 text-white/75 ring-white/10 hover:bg-white/15'
                                            }`}
                                        >
                                            <Zap size={16} className={isHDR ? 'fill-current' : ''} />
                                            HDR
                                        </button>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={handleSubmit}
                                    disabled={!file || isUploading || isPreparing}
                                    className="w-full py-3.5 bg-accent text-accent-contrast font-extrabold rounded-2xl hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-lg shadow-accent/25 text-sm sm:text-base"
                                >
                                    {isUploading ? (
                                        <>
                                            <Spinner size={18} />
                                            <span>Subiendo historia...</span>
                                        </>
                                    ) : (
                                        'Compartir Historia'
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4 pt-[calc(var(--safe-top,env(safe-area-inset-top,0px))+16px)] animate-[fade-in_0.2s_ease-out]" onClick={onClose}>
                        <GlassCard className="glass w-full max-w-md p-0 mt-auto sm:mt-0 relative z-10 animate-[slide-up_0.3s_ease-out] rounded-t-[32px] sm:rounded-[32px] rounded-b-none sm:rounded-b-[32px] shadow-2xl border-none ring-1 ring-black/5 dark:ring-white/10 flex flex-col max-h-[calc(100vh-var(--safe-top,env(safe-area-inset-top,0px))-16px)] sm:max-h-[90vh] bg-bg-primary overflow-hidden" onClick={(e) => e.stopPropagation()}>

                            {/* Drag Handle para móvil */}
                            <div className="w-12 h-1.5 bg-black/10 dark:bg-white/20 rounded-full mx-auto mt-4 sm:hidden shrink-0" />

                            {/* Header transparente sin background */}
                            <div className="px-5 sm:px-8 pt-4 sm:pt-8 pb-4 flex justify-between items-center z-10 shrink-0">
                                <h3 className="text-xl font-bold text-text-primary">Nueva Historia</h3>
                                <LiquidGlassCloseButton onClick={onClose} />
                            </div>

                            <div className="flex-1 overflow-y-auto px-5 sm:px-8 pb-[calc(2rem+var(--safe-bottom))] sm:pb-8 flex flex-col custom-scrollbar pt-2">
                                {uploadHintError && (
                                    <div className="mb-4 px-3.5 py-2.5 rounded-2xl bg-red-500/10 ring-1 ring-red-500/25 text-red-500 text-xs font-bold text-center">
                                        {uploadHintError}
                                    </div>
                                )}

                                <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full my-auto py-2">
                                    <div
                                        onClick={() => cameraPhotoInputRef.current?.click()}
                                        className="aspect-square ring-2 ring-dashed ring-accent/30 rounded-[24px] bg-black/5 dark:bg-white/5 flex flex-col items-center justify-center gap-2 sm:gap-3 cursor-pointer hover:bg-accent/5 hover:ring-accent/50 transition-all group"
                                    >
                                        <div className="p-3 sm:p-4 bg-accent/10 rounded-[16px] sm:rounded-[18px] group-hover:scale-110 transition-transform text-accent">
                                            <Camera size={28} />
                                        </div>
                                        <p className="text-accent font-bold text-xs sm:text-sm">Foto</p>
                                    </div>

                                    <div
                                        onClick={() => cameraVideoInputRef.current?.click()}
                                        className="aspect-square ring-2 ring-dashed ring-red-500/30 rounded-[24px] bg-black/5 dark:bg-white/5 flex flex-col items-center justify-center gap-2 sm:gap-3 cursor-pointer hover:bg-red-500/5 hover:ring-red-500/50 transition-all group"
                                    >
                                        <div className="p-3 sm:p-4 bg-red-500/10 rounded-[16px] sm:rounded-[18px] group-hover:scale-110 transition-transform text-red-500">
                                            <VideoIcon size={28} />
                                        </div>
                                        <p className="text-red-500 font-bold text-xs sm:text-sm">Vídeo</p>
                                    </div>

                                    <div
                                        onClick={() => galleryInputRef.current?.click()}
                                        className="aspect-square ring-2 ring-dashed ring-black/20 dark:ring-white/20 rounded-[24px] bg-black/5 dark:bg-white/5 flex flex-col items-center justify-center gap-2 sm:gap-3 cursor-pointer hover:bg-black/10 dark:hover:bg-white/10 transition-all group"
                                    >
                                        <div className="p-3 sm:p-4 bg-black/5 dark:bg-white/5 rounded-[16px] sm:rounded-[18px] group-hover:scale-110 transition-transform text-text-secondary">
                                            <ImageIcon size={28} />
                                        </div>
                                        <p className="text-text-secondary font-bold text-xs sm:text-sm">Galería</p>
                                    </div>
                                </div>
                            </div>
                        </GlassCard>
                    </div>
                )}

                <input type="file" ref={galleryInputRef} onChange={handleFileChange} accept="image/*,video/*" className="hidden" onClick={(e) => onInputClick(e, 'gallery')} />
                <input type="file" ref={cameraPhotoInputRef} onChange={handleFileChange} accept="image/*" capture="environment" className="hidden" onClick={(e) => onInputClick(e, 'camera')} />
                <input type="file" ref={cameraVideoInputRef} onChange={handleFileChange} accept="video/*" capture="environment" className="hidden" onClick={(e) => onInputClick(e, 'video')} />
            </ModalPortal>

            {isCropping && rawImageSrc && (
                <StoryCropModal
                    imageSrc={rawImageSrc}
                    onComplete={handleCropComplete}
                    onCancel={handleCropCancel}
                />
            )}

            <React.Suspense fallback={null}>
                <PermissionModal
                    isOpen={showPermissionModal}
                    onClose={() => setShowPermissionModal(false)}
                    permissionName="Galería / Cámara"
                />
            </React.Suspense>
        </>
    );
};

// --- Componentes Extraídos ---

const TabButton = ({ id, icon: Icon, label, badge, isActive, onClick }) => (
    <button
        onClick={() => onClick(id)}
        className={`flex items-center gap-2 py-2.5 px-5 rounded-full font-bold text-sm whitespace-nowrap transition-all duration-300 flex-shrink-0 outline-none
        ${isActive
                ? 'bg-accent text-accent-contrast scale-105'
                : 'bg-black/5 dark:bg-white/5 text-text-secondary hover:bg-black/10 dark:hover:bg-white/10 hover:text-text-primary'
            }`}
    >
        <Icon size={18} />
        <span>{label}</span>
        {badge > 0 && (
            <span className="bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full shadow-sm ml-1">
                {badge}
            </span>
        )}
    </button>
);

const UserListItem = ({ user, action, subtext, isHighlighted, onNavigate }) => {
    const fixedUser = {
        ...user,
        avatar: getFullImageUrl(user.profile_image_url || user.avatar),
        profile_image_url: getFullImageUrl(user.profile_image_url || user.avatar)
    };

    return (
        <div
            onClick={() => onNavigate(user.id)}
            className={`flex items-center justify-between p-4 mb-3 rounded-[24px] transition-all duration-300 cursor-pointer group
          ${isHighlighted
                    ? 'bg-accent/10 ring-1 ring-accent/30 shadow-md scale-[1.02]'
                    : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
        >
            <div className="flex items-center gap-4 flex-1 min-w-0 pr-3">
                <UserAvatar user={fixedUser} size={12} className="w-12 h-12 shadow-sm transition-transform group-hover:scale-105 shrink-0" />
                <div className="flex-1 min-w-0">
                    <p className={`font-bold text-base transition-colors truncate ${isHighlighted ? 'text-accent' : 'text-text-primary group-hover:text-accent'}`}>
                        {user.username || user.name || 'Usuario'}
                    </p>
                    <p className="text-xs font-medium text-text-secondary mt-0.5 truncate">
                        {subtext || `Nivel ${user.level || 1} • ${user.xp || 0} XP`}
                    </p>
                </div>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
                {action}
                {!action && <ChevronRight size={20} className="text-text-muted group-hover:text-text-primary transition-colors" />}
            </div>
        </div>
    );
};

// --- Input Base Class para Modales ---
const baseInputClasses = 'w-full bg-black/5 dark:bg-white/5 border-none ring-1 ring-black/5 dark:ring-white/10 rounded-[20px] px-5 py-4 text-text-primary focus:ring-4 focus:ring-accent/20 outline-none transition-all font-medium placeholder:text-text-muted';

export default function Social({ setView }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'feed');

    const [searchQuery, setSearchQuery] = useState('');
    const [searchPage, setSearchPage] = useState(1);
    const [friendsPage, setFriendsPage] = useState(1);
    const FRIENDS_PER_PAGE = 5;
    const ITEMS_PER_PAGE = 10;

    const [highlightedId, setHighlightedId] = useState(null);
    const [leaderboardMode, setLeaderboardMode] = useState('xp');
    const [customLeaderboard, setCustomLeaderboard] = useState({ consistency: [], streak: [] });
    const [isModeLeaderboardLoading, setIsModeLeaderboardLoading] = useState(false);
    const [deleteConfirmation, setDeleteConfirmation] = useState({ isOpen: false, friendId: null });
    const [isDeleting, setIsDeleting] = useState(false);

    // --- Estados para Historias ---
    const [viewingStoryUserId, setViewingStoryUserId] = useState(null);
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [showTermsModal, setShowTermsModal] = useState(false);
    const [isUploadingStory, setIsUploadingStory] = useState(false);

    // --- Estados para Grupos ---
    const [mySquads, setMySquads] = useState([]);
    const [selectedSquad, setSelectedSquad] = useState(null);
    const [isSquadsLoading, setIsSquadsLoading] = useState(false);
    const [showCreateSquadModal, setShowCreateSquadModal] = useState(false);
    const [showJoinSquadModal, setShowJoinSquadModal] = useState(false);
    const [squadForm, setSquadForm] = useState({ name: '', description: '', invite_code: '' });

    const [leaveSquadConfirmation, setLeaveSquadConfirmation] = useState({ isOpen: false, squadId: null });
    const [isLeavingSquad, setIsLeavingSquad] = useState(false);

    const [deleteSquadConfirmation, setDeleteSquadConfirmation] = useState({ isOpen: false, squadId: null });
    const [isDeletingSquad, setIsDeletingSquad] = useState(false);

    const { showToast } = useToast();

    const { 
        userProfile,
        socialFriends,
        socialRequests,
        socialSearchResults,
        socialLeaderboard,
        isSocialLoading,
        searchUsers,
        fetchFriends,
        fetchFriendRequests,
        sendFriendRequest,
        respondFriendRequest,
        removeFriend,
        fetchLeaderboard,
        stories,
        myStories,
        fetchStories,
        uploadStory,
        subscribeToStories,
        subscribeToSocialEvents
     } = useAppStore(useShallow(state => ({ userProfile: state.userProfile, socialFriends: state.socialFriends, socialRequests: state.socialRequests, socialSearchResults: state.socialSearchResults, socialLeaderboard: state.socialLeaderboard, isSocialLoading: state.isSocialLoading, searchUsers: state.searchUsers, fetchFriends: state.fetchFriends, fetchFriendRequests: state.fetchFriendRequests, sendFriendRequest: state.sendFriendRequest, respondFriendRequest: state.respondFriendRequest, removeFriend: state.removeFriend, fetchLeaderboard: state.fetchLeaderboard, stories: state.stories, myStories: state.myStories, fetchStories: state.fetchStories, uploadStory: state.uploadStory, subscribeToStories: state.subscribeToStories, subscribeToSocialEvents: state.subscribeToSocialEvents })));

    // Carga inicial (sin las historias ni leaderboard innecesario)
    useEffect(() => {
        fetchFriends();
        fetchFriendRequests();
        fetchStories?.();
        subscribeToStories();
        subscribeToSocialEvents();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Cargar leaderboard solo al acceder a la pestaña de ranking
    useEffect(() => {
        if (activeTab !== 'leaderboard') return;
        if (leaderboardMode === 'xp') {
            fetchLeaderboard();
            return;
        }
        let active = true;
        setIsModeLeaderboardLoading(true);
        socialService.getLeaderboard(leaderboardMode)
            .then((data) => {
                if (!active) return;
                setCustomLeaderboard((prev) => ({
                    ...prev,
                    [leaderboardMode]: Array.isArray(data) ? data : (data?.data || [])
                }));
            })
            .catch(() => {
                if (active) showToast('Error al cargar ranking', 'error');
            })
            .finally(() => {
                if (active) setIsModeLeaderboardLoading(false);
            });
        return () => { active = false; };
    }, [activeTab, leaderboardMode, fetchLeaderboard]);

    // Carga de historias EXACTAMENTE cuando ya tenemos nuestro ID
    useEffect(() => {
        if (userProfile?.id) {
            fetchStories(userProfile.id);
        }
    }, [userProfile?.id, fetchStories]);

    useEffect(() => {
        const tab = searchParams.get('tab');
        const highlight = searchParams.get('highlight');
        if (tab && ['feed', 'friends', 'requests', 'search', 'leaderboard', 'squads'].includes(tab)) setActiveTab(tab);
        if (highlight) {
            setHighlightedId(parseInt(highlight));
            const timer = setTimeout(() => setHighlightedId(null), 5000);
            return () => clearTimeout(timer);
        }
    }, [searchParams]);

    const changeTab = (newTab) => {
        setActiveTab(newTab);
        setSearchParams({ tab: newTab });
    };

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            if (searchQuery.trim()) {
                setSearchPage(1);
                searchUsers(searchQuery);
            }
        }, 500);
        return () => clearTimeout(delayDebounceFn);
    }, [searchQuery, searchUsers]);

    const handleSearch = (e) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            setSearchPage(1);
            searchUsers(searchQuery);
        }
    };

    // --- Lógica de Grupos ---
    useEffect(() => {
        if (activeTab === 'squads') {
            loadMySquads();
        }
    }, [activeTab]);

    const loadMySquads = async () => {
        setIsSquadsLoading(true);
        try {
            const data = await socialService.getMySquads();
            setMySquads(data || []);
        } catch (err) {
            showToast('Error al cargar grupos', 'error');
        } finally {
            setIsSquadsLoading(false);
        }
    };

    const loadSquadLeaderboard = async (squadId) => {
        setIsSquadsLoading(true);
        try {
            const data = await socialService.getSquadLeaderboard(squadId);
            setSelectedSquad(data);
        } catch (err) {
            showToast('Error al cargar ranking', 'error');
        } finally {
            setIsSquadsLoading(false);
        }
    };

    const handleCreateSquad = async (e) => {
        e.preventDefault();
        if (!squadForm.name.trim()) {
            showToast('Introduce un nombre para el grupo', 'error');
            return;
        }
        try {
            await socialService.createSquad({ name: squadForm.name, description: squadForm.description });
            showToast('Grupo creado', 'success');
            setShowCreateSquadModal(false);
            setSquadForm({ name: '', description: '', invite_code: '' });
            loadMySquads();
        } catch (err) {
            showToast('Error al crear el grupo', 'error');
        }
    };

    const handleJoinSquad = async (e) => {
        e.preventDefault();
        if (!squadForm.invite_code.trim()) {
            showToast('Introduce el código de invitación', 'error');
            return;
        }
        try {
            await socialService.joinSquad(squadForm.invite_code);
            showToast('Te has unido al grupo', 'success');
            setShowJoinSquadModal(false);
            setSquadForm({ name: '', description: '', invite_code: '' });
            loadMySquads();
        } catch (err) {
            showToast(err.response?.data?.error || 'Error al unirse', 'error');
        }
    };

    const confirmLeaveSquad = async () => {
        if (!leaveSquadConfirmation.squadId) return;
        setIsLeavingSquad(true);
        try {
            await socialService.leaveSquad(leaveSquadConfirmation.squadId);
            showToast('Has abandonado el grupo', 'success');
            setSelectedSquad(null);
            loadMySquads();
        } catch (err) {
            showToast(err.response?.data?.error || 'Error al abandonar el grupo', 'error');
        } finally {
            setIsLeavingSquad(false);
            setLeaveSquadConfirmation({ isOpen: false, squadId: null });
        }
    };

    const confirmDeleteSquad = async () => {
        if (!deleteSquadConfirmation.squadId) return;
        setIsDeletingSquad(true);
        try {
            await socialService.deleteSquad(deleteSquadConfirmation.squadId);
            showToast('Grupo eliminado', 'success');
            setSelectedSquad(null);
            loadMySquads();
        } catch (err) {
            showToast(err.response?.data?.error || 'Error al eliminar el grupo', 'error');
        } finally {
            setIsDeletingSquad(false);
            setDeleteSquadConfirmation({ isOpen: false, squadId: null });
        }
    };

    const copyInviteCode = (code) => {
        navigator.clipboard.writeText(code);
        showToast('Código copiado', 'success');
    };

    // --- Lógica de Historias ---
    const initiateStoryUpload = () => {
        const termsAccepted = localStorage.getItem('story_terms_accepted');
        if (termsAccepted === 'true') {
            setShowUploadModal(true);
        } else {
            setShowTermsModal(true);
        }
    };

    const handleAcceptTerms = () => {
        localStorage.setItem('story_terms_accepted', 'true');
        setShowTermsModal(false);
        setShowUploadModal(true);
    };

    const handleRejectTerms = () => {
        setShowTermsModal(false);
    };

    const handleUploadStory = async (file, privacy, isHDR) => {
        setIsUploadingStory(true);
        try {
            const result = await uploadStory(file, privacy, isHDR);
            if (result && result.success) {
                showToast('Historia subida con éxito', 'success');
                setShowUploadModal(false);
            } else {
                showToast(result?.error || 'Error al subir historia', 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Ocurrió un error inesperado', 'error');
        } finally {
            setIsUploadingStory(false);
        }
    };

    const handleMyStoryClick = () => {
        if (myStories.length > 0) {
            setViewingStoryUserId(userProfile.id);
        } else {
            initiateStoryUpload();
        }
    };

    const visibleStories = useMemo(() => {
        if (!Array.isArray(stories)) return [];
        const friendsList = Array.isArray(socialFriends) ? socialFriends : [];
        const myId = userProfile?.id;
        return stories.filter(storyUser => {
            if (!storyUser) return false;
            if (myId != null && String(storyUser.userId) === String(myId)) return false;
            const isFriend = friendsList.some(f => f && String(f.id) === String(storyUser.userId));
            const hasPublicStories = Array.isArray(storyUser.items) && storyUser.items.some(item => item && item.privacy === 'public');
            return isFriend || hasPublicStories;
        });
    }, [stories, socialFriends, userProfile?.id]);

    // --- Acciones de Amigos ---
    const handleSendRequest = async (e, targetUserId) => {
        e.stopPropagation();
        const success = await sendFriendRequest(targetUserId);
        if (success) showToast('Solicitud enviada', 'success');
        else showToast('Error al enviar solicitud', 'error');
    };

    const handleRespond = async (e, requestId, action) => {
        e.stopPropagation();
        await respondFriendRequest(requestId, action);
    };

    const handleRemoveFriend = (e, friendId) => {
        e.stopPropagation();
        setDeleteConfirmation({ isOpen: true, friendId });
    };

    const confirmDeleteFriend = async () => {
        if (!deleteConfirmation.friendId) return;
        setIsDeleting(true);
        await removeFriend(deleteConfirmation.friendId);
        showToast('Amigo eliminado', 'success');
        setIsDeleting(false);
        setDeleteConfirmation({ isOpen: false, friendId: null });
    };

    const goToProfile = (userId) => {
        if (userId === userProfile?.id) setView('profile');
        else setView('publicProfile', { userId });
    };

    // --- Renderers de Contenido ---
    const renderFriends = () => {
        const friendsList = Array.isArray(socialFriends) ? socialFriends : [];
        const totalFriends = friendsList.length;
        const totalPages = Math.ceil(totalFriends / FRIENDS_PER_PAGE);
        const paginatedFriends = friendsList.slice((friendsPage - 1) * FRIENDS_PER_PAGE, friendsPage * FRIENDS_PER_PAGE);

        return (
            <GlassCard className="glass p-6 sm:p-8 rounded-[32px] border-none ring-1 ring-black/5 dark:ring-white/10">
                <h3 className="text-2xl font-extrabold text-text-primary mb-6">Mis Amigos <span className="text-text-muted text-lg font-medium">({socialFriends.length})</span></h3>
                {socialFriends.length === 0 ? (
                    <div className="text-center py-16 bg-black/5 dark:bg-white/5 rounded-[24px]">
                        <Users size={48} className="mx-auto mb-4 text-text-muted opacity-50" />
                        <p className="text-lg font-bold text-text-primary">Aún no tienes amigos agregados</p>
                        <button onClick={() => changeTab('search')} className="mt-4 px-6 py-3 bg-accent/10 text-accent font-bold rounded-full hover:bg-accent/20 transition-colors">Buscar personas</button>
                    </div>
                ) : (
                    <div className="flex flex-col">
                        {paginatedFriends.map((friend) => (
                            <UserListItem
                                key={friend.id}
                                user={friend}
                                isHighlighted={highlightedId === friend.id}
                                onNavigate={goToProfile}
                                action={
                                    <button onClick={(e) => handleRemoveFriend(e, friend.id)} className="p-3 bg-red-500/10 text-red-500 rounded-[14px] hover:bg-red-500 hover:text-white transition-colors z-10" title="Eliminar amigo"><UserX size={18} /></button>
                                }
                            />
                        ))}
                    </div>
                )}
                {totalPages > 1 && (
                    <div className="flex justify-between items-center pt-6 mt-2">
                        <button onClick={() => setFriendsPage(p => Math.max(1, p - 1))} disabled={friendsPage === 1} className="p-3 bg-black/5 dark:bg-white/5 rounded-full text-text-secondary hover:text-text-primary disabled:opacity-30 transition-colors"><ChevronLeft size={20} /></button>
                        <span className="text-sm font-bold text-text-secondary">Página {friendsPage} de {totalPages}</span>
                        <button onClick={() => setFriendsPage(p => Math.min(totalPages, p + 1))} disabled={friendsPage === totalPages} className="p-3 bg-black/5 dark:bg-white/5 rounded-full text-text-secondary hover:text-text-primary disabled:opacity-30 transition-colors"><ChevronRight size={20} /></button>
                    </div>
                )}
            </GlassCard>
        );
    };

    const renderRequests = () => {
        const received = Array.isArray(socialRequests?.received) ? socialRequests.received : [];
        const sent = Array.isArray(socialRequests?.sent) ? socialRequests.sent : [];
        return (
            <div className="space-y-8">
                <GlassCard className="glass p-6 sm:p-8 rounded-[32px] border-none ring-1 ring-black/5 dark:ring-white/10">
                    <h3 className="text-2xl font-extrabold text-text-primary mb-6 flex items-center gap-3">
                        Solicitudes Recibidas {received.length > 0 && <span className="bg-accent text-accent-contrast text-sm px-3 py-1 rounded-full font-bold shadow-md shadow-accent/20">{received.length}</span>}
                    </h3>
                    {received.length === 0 ? (
                        <div className="text-center py-12 bg-black/5 dark:bg-white/5 rounded-[24px]">
                            <p className="text-text-secondary font-medium">No tienes solicitudes pendientes.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col">
                            {received.map((req) => (
                                <UserListItem key={req.id} user={req.Requester} onNavigate={goToProfile} subtext="Quiere ser tu amigo" action={
                                    <div className="flex gap-2 z-10">
                                        <button onClick={(e) => handleRespond(e, req.id, 'accept')} className="p-3 bg-green-500/10 text-green-500 hover:bg-green-500 hover:text-white rounded-[14px] transition-colors"><Check size={20} /></button>
                                        <button onClick={(e) => handleRespond(e, req.id, 'reject')} className="p-3 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-[14px] transition-colors"><X size={20} /></button>
                                    </div>
                                } />
                            ))}
                        </div>
                    )}
                </GlassCard>
                {sent.length > 0 && (
                    <GlassCard className="glass p-6 sm:p-8 rounded-[32px] border-none ring-1 ring-black/5 dark:ring-white/10">
                        <h3 className="text-xl font-bold text-text-primary mb-6">Solicitudes Enviadas</h3>
                        <div className="flex flex-col">
                            {sent.map((req) => (
                                <UserListItem key={req.id} user={req.Addressee} onNavigate={goToProfile} subtext="Solicitud pendiente" action={<span className="text-xs font-bold text-text-secondary bg-black/5 dark:bg-white/5 px-3 py-1.5 rounded-lg">Esperando</span>} />
                            ))}
                        </div>
                    </GlassCard>
                )}
            </div>
        );
    };

    const renderSearch = () => {
        const resultsList = Array.isArray(socialSearchResults) ? socialSearchResults : [];
        const totalResults = resultsList.length;
        const totalPages = Math.ceil(totalResults / ITEMS_PER_PAGE);
        const paginatedResults = resultsList.slice((searchPage - 1) * ITEMS_PER_PAGE, searchPage * ITEMS_PER_PAGE);

        return (
            <div className="space-y-6 mx-auto w-full">
                <form noValidate onSubmit={handleSearch}>
                    <GlassCard className="glass p-3 rounded-full flex items-center gap-3 focus-within:ring-2 focus-within:ring-accent/50 transition-all border-none ring-1 ring-black/5 dark:ring-white/10 shadow-sm">
                        <Search size={22} className="text-text-muted ml-3 shrink-0" />
                        <input type="text" placeholder="Buscar por nombre de usuario..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-transparent border-none outline-none text-text-primary flex-1 min-w-0 font-medium placeholder:text-text-muted py-2" />
                        <button type="submit" disabled={isSocialLoading} className="bg-accent text-accent-contrast font-bold px-6 py-3 rounded-full active:scale-95 transition-all shrink-0">
                            {isSocialLoading ? <Spinner size={20} color="#fff" /> : 'Buscar'}
                        </button>
                    </GlassCard>
                </form>
                {totalResults > 0 && (
                    <GlassCard className="glass p-6 sm:p-8 rounded-[32px] border-none ring-1 ring-black/5 dark:ring-white/10">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-text-primary">Resultados</h3>
                            <span className="text-sm font-bold text-text-secondary bg-black/5 dark:bg-white/5 px-3 py-1 rounded-full">{totalResults} encontrados</span>
                        </div>
                        <div className="flex flex-col">
                            {paginatedResults.map((user) => {
                                const isMe = user.id === userProfile?.id;
                                const isFriend = Array.isArray(socialFriends) && socialFriends.some(f => f && f.id === user.id);
                                const hasSentRequest = Array.isArray(socialRequests?.sent) && socialRequests.sent.some(r => r && r.addressee_id === user.id);
                                return (
                                    <UserListItem key={user.id} user={user} onNavigate={goToProfile} action={
                                        !isMe && !isFriend && !hasSentRequest ? (
                                            <button onClick={(e) => handleSendRequest(e, user.id)} className="p-3 bg-accent text-accent-contrast shadow-sm hover:brightness-110 active:scale-95 rounded-[14px] transition-all z-10"><UserPlus size={20} /></button>
                                        ) : isFriend ? <span className="text-xs font-bold text-green-500 bg-green-500/10 px-3 py-1.5 rounded-lg">Amigo</span> : hasSentRequest ? <span className="text-xs font-bold text-text-secondary bg-black/5 dark:bg-white/5 px-3 py-1.5 rounded-lg">Enviada</span> : isMe ? <span className="text-xs font-bold text-text-secondary bg-black/5 dark:bg-white/5 px-3 py-1.5 rounded-lg">Tú</span> : null
                                    } />
                                );
                            })}
                        </div>
                        {totalPages > 1 && (
                            <div className="flex justify-between items-center pt-6 mt-2">
                                <button onClick={() => setSearchPage(p => Math.max(1, p - 1))} disabled={searchPage === 1} className="p-3 bg-black/5 dark:bg-white/5 rounded-full text-text-secondary hover:text-text-primary disabled:opacity-30 transition-colors"><ChevronLeft size={20} /></button>
                                <span className="text-sm font-bold text-text-secondary">Página {searchPage} de {totalPages}</span>
                                <button onClick={() => setSearchPage(p => Math.min(totalPages, p + 1))} disabled={searchPage === totalPages} className="p-3 bg-black/5 dark:bg-white/5 rounded-full text-text-secondary hover:text-text-primary disabled:opacity-30 transition-colors"><ChevronRight size={20} /></button>
                            </div>
                        )}
                    </GlassCard>
                )}
                {totalResults === 0 && searchQuery && !isSocialLoading && (
                    <div className="text-center py-12 bg-black/5 dark:bg-white/5 rounded-[32px] mt-6">
                        <Search size={40} className="mx-auto mb-4 text-text-muted opacity-50" />
                        <p className="text-lg font-bold text-text-primary">No se encontraron usuarios</p>
                    </div>
                )}
            </div>
        );
    };

    const renderLeaderboard = () => {
        const activeList = leaderboardMode === 'xp'
            ? (Array.isArray(socialLeaderboard) ? socialLeaderboard : [])
            : (Array.isArray(customLeaderboard[leaderboardMode]) ? customLeaderboard[leaderboardMode] : []);
        const metricHeader = leaderboardMode === 'consistency'
            ? 'Días 30d'
            : leaderboardMode === 'streak'
            ? 'Racha'
            : 'XP';
        const subtitle = leaderboardMode === 'consistency'
            ? 'Ordenado por días distintos entrenados en los últimos 30 días.'
            : leaderboardMode === 'streak'
            ? 'Ordenado por racha activa actual.'
            : 'Ordenado por XP acumulado total.';

        return (
        <GlassCard className="glass p-4 sm:p-8 rounded-[32px] border-none ring-1 ring-black/5 dark:ring-white/10 overflow-hidden">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                <h3 className="text-xl sm:text-2xl font-extrabold text-text-primary flex items-center gap-2 sm:gap-3">
                    <div className="p-2 sm:p-2.5 bg-yellow-500/10 rounded-[12px] sm:rounded-[16px] text-yellow-500">
                        <Trophy size={20} className="sm:hidden" />
                        <Trophy size={24} className="hidden sm:block" />
                    </div>
                    Ranking Global
                </h3>
                <span className="text-[10px] sm:text-xs font-bold text-accent bg-accent/10 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full uppercase tracking-wider">Top 50</span>
            </div>

            <div className="mb-3">
                <GlassSegmentedTabs
                    id="leaderboard-mode-tabs"
                    fullWidth
                    size="md"
                    ariaLabel="Tipo de ranking"
                    value={leaderboardMode}
                    onChange={setLeaderboardMode}
                    items={[
                        { value: 'xp', label: 'XP', icon: Zap },
                        { value: 'consistency', label: 'Constancia', icon: Activity },
                        { value: 'streak', label: 'Racha', icon: Flame },
                    ]}
                />
                <p className="text-[11px] sm:text-xs font-medium text-text-secondary mt-2 px-1">
                    {subtitle}
                </p>
            </div>
            
            {isModeLeaderboardLoading && leaderboardMode !== 'xp' && activeList.length === 0 ? (
                <div className="flex justify-center py-10"><Spinner size={28} /></div>
            ) : (
            <div className="flex flex-col">
                <div className="flex text-[10px] sm:text-xs text-text-muted pb-3 mb-2 uppercase tracking-widest font-bold border-b border-black/5 dark:border-white/10 px-1 sm:px-2">
                    <span className="w-6 sm:w-10 text-center">#</span>
                    <span className="flex-1 pl-2">Atleta</span>
                    <span className="w-12 sm:w-16 text-right">Nivel</span>
                    {leaderboardMode === 'xp' && <span className="w-12 sm:w-20 text-right">Racha</span>}
                    <span className="w-20 sm:w-24 text-right">{metricHeader}</span>
                </div>
                {activeList.map((user, index) => {
                    const isMe = user.id === userProfile?.id;
                    const fixedUser = { ...user, avatar: getFullImageUrl(user.profile_image_url || user.avatar) };

                    return (
                        <div key={user.id} onClick={() => goToProfile(user.id)} className={`flex items-center p-2 sm:p-3 rounded-[16px] sm:rounded-[20px] mb-2 cursor-pointer transition-all duration-300 hover:bg-black/5 dark:hover:bg-white/5 ${isMe ? 'bg-accent/10 ring-1 ring-accent/30 scale-[1.02] shadow-sm my-3' : ''}`}>
                            <div className="w-6 sm:w-10 flex justify-center font-black text-text-secondary text-base sm:text-lg shrink-0">
                                {index + 1 === 1 ? <Medal size={20} className="text-yellow-400 drop-shadow-md sm:w-6 sm:h-6" /> : index + 1 === 2 ? <Medal size={20} className="text-gray-400 drop-shadow-md sm:w-6 sm:h-6" /> : index + 1 === 3 ? <Medal size={20} className="text-amber-700 drop-shadow-md sm:w-6 sm:h-6" /> : <span className="text-xs sm:text-sm opacity-60">#{index + 1}</span>}
                            </div>
                            <div className="flex-1 flex items-center gap-2 sm:gap-4 min-w-0 pl-1 sm:pl-2">
                                <UserAvatar user={fixedUser} size={10} maskStaffRoles className="w-8 h-8 sm:w-10 sm:h-10 shadow-sm shrink-0" />
                                <span className={`truncate text-xs sm:text-base ${isMe ? 'text-accent font-extrabold' : 'text-text-primary font-bold'}`}>{user.username} {isMe && "(Tú)"}</span>
                            </div>
                            <div className="w-12 sm:w-16 flex justify-end shrink-0 -my-2">
                                <div className="scale-[0.55] sm:scale-[0.65] origin-right">
                                    <LevelBadge level={user.level || 1} size="sm" />
                                </div>
                            </div>
                            {leaderboardMode === 'xp' && (
                                <div className="w-12 sm:w-20 text-right text-[11px] sm:text-sm text-orange-500 font-extrabold flex items-center justify-end gap-1 shrink-0">
                                    <Flame size={13} className="shrink-0" fill="currentColor" /> {user.streak || 0}
                                </div>
                            )}
                            <div className="w-20 sm:w-24 text-right text-xs sm:text-sm text-text-primary font-mono font-bold tracking-tight shrink-0">
                                {leaderboardMode === 'consistency'
                                    ? <span className="text-emerald-500 font-extrabold">{user.activeDays30d || 0} d</span>
                                    : leaderboardMode === 'streak'
                                    ? <span className="text-orange-500 font-extrabold inline-flex items-center gap-1"><Flame size={13} fill="currentColor" /> {user.streak || 0}</span>
                                    : user.xp?.toLocaleString()}
                            </div>
                        </div>
                    );
                })}
                {activeList.length === 0 && (
                    <p className="text-center text-sm text-text-secondary py-8">No hay atletas en este ranking todavía.</p>
                )}
            </div>
            )}
        </GlassCard>
        );
    };

    const renderSquads = () => {
        if (isSquadsLoading) {
            return <div className="flex justify-center py-10"><Spinner size={30} /></div>;
        }

        if (selectedSquad) {
            const myMembership = selectedSquad.Members?.find(m => m.id === userProfile?.id);
            const amIAdmin = myMembership?.SquadMember?.role === 'admin';

            return (
                <GlassCard className="glass p-4 sm:p-8 rounded-[32px] border-none ring-1 ring-black/5 dark:ring-white/10 overflow-hidden animate-[fade-in_0.3s_ease-out]">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                        <div className="flex items-center gap-4 min-w-0">
                            <LiquidGlassBackButton onClick={() => setSelectedSquad(null)} ariaLabel="Volver a Grupos" title="Volver a Grupos" />
                            <div className="min-w-0 flex-1">
                                <h3 className="text-xl sm:text-2xl font-extrabold text-text-primary flex items-start gap-2 leading-snug">
                                    <Shield className="text-accent shrink-0 mt-1" size={20} /> <span>{selectedSquad.name}</span>
                                </h3>
                                {selectedSquad.description && <p className="text-xs sm:text-sm text-text-secondary mt-1 font-medium leading-snug">{selectedSquad.description}</p>}
                            </div>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
                            <button
                                onClick={() => copyInviteCode(selectedSquad.invite_code)}
                                className="flex-1 sm:flex-initial text-xs sm:text-sm font-bold text-text-primary bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 px-3 sm:px-4 py-2 sm:py-2.5 rounded-[12px] sm:rounded-[16px] flex items-center justify-center gap-2 transition-colors"
                            >
                                <Copy size={16} className="sm:w-[18px] sm:h-[18px]" /> <span className="hidden sm:inline">Código</span>
                            </button>
                            {!amIAdmin ? (
                                <button
                                    onClick={() => setLeaveSquadConfirmation({ isOpen: true, squadId: selectedSquad.id })}
                                    className="flex-1 sm:flex-initial text-xs sm:text-sm font-bold text-red-500 bg-red-500/10 hover:bg-red-500 hover:text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-[12px] sm:rounded-[16px] flex items-center justify-center gap-2 transition-colors"
                                >
                                    <LogOut size={16} className="sm:w-[18px] sm:h-[18px]" /> <span className="hidden sm:inline">Salir</span>
                                </button>
                            ) : (
                                <button
                                    onClick={() => setDeleteSquadConfirmation({ isOpen: true, squadId: selectedSquad.id })}
                                    className="flex-1 sm:flex-initial text-xs sm:text-sm font-bold text-red-500 bg-red-500/10 hover:bg-red-500 hover:text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-[12px] sm:rounded-[16px] flex items-center justify-center gap-2 transition-colors"
                                >
                                    <Trash2 size={16} className="sm:w-[18px] sm:h-[18px]" /> <span className="hidden sm:inline">Eliminar</span>
                                </button>
                            )}
                        </div>
                    </div>
                    
                    <div className="flex flex-col">
                        <div className="flex text-[10px] sm:text-xs text-text-muted pb-3 mb-2 uppercase tracking-widest font-bold border-b border-black/5 dark:border-white/10 px-1 sm:px-2">
                            <span className="w-6 sm:w-10 text-center">#</span><span className="flex-1 pl-2">Miembro</span><span className="w-14 sm:w-24 text-right">Racha</span><span className="w-16 sm:w-24 text-right">XP</span>
                        </div>
                        {selectedSquad.Members?.map((user, index) => {
                            const isMe = user.id === userProfile?.id;
                            const fixedUser = { ...user, avatar: getFullImageUrl(user.profile_image_url || user.avatar) };

                            return (
                                <div key={user.id} onClick={() => goToProfile(user.id)} className={`flex items-center p-2 sm:p-3 rounded-[16px] sm:rounded-[20px] mb-2 cursor-pointer transition-all duration-300 hover:bg-black/5 dark:hover:bg-white/5 ${isMe ? 'bg-accent/10 ring-1 ring-accent/30 scale-[1.02] shadow-sm my-3' : ''}`}>
                                    <div className="w-6 sm:w-10 flex justify-center font-black text-text-secondary text-base sm:text-lg shrink-0">
                                        {index + 1 === 1 ? <Medal size={20} className="text-yellow-400 drop-shadow-md sm:w-6 sm:h-6" /> : index + 1 === 2 ? <Medal size={20} className="text-gray-400 drop-shadow-md sm:w-6 sm:h-6" /> : index + 1 === 3 ? <Medal size={20} className="text-amber-700 drop-shadow-md sm:w-6 sm:h-6" /> : <span className="text-xs sm:text-sm opacity-60">#{index + 1}</span>}
                                    </div>
                                    <div className="flex-1 flex items-center gap-2 sm:gap-4 min-w-0 pl-1 sm:pl-2">
                                        <UserAvatar user={fixedUser} size={10} maskStaffRoles className="w-8 h-8 sm:w-10 sm:h-10 shadow-sm shrink-0" />
                                        <div className="flex flex-col min-w-0">
                                            <span className={`truncate text-xs sm:text-base ${isMe ? 'text-accent font-extrabold' : 'text-text-primary font-bold'}`}>{user.username} {isMe && "(Tú)"}</span>
                                            <span className="text-[9px] sm:text-[10px] font-bold text-text-tertiary capitalize mt-0.5 bg-black/5 dark:bg-white/5 px-1.5 sm:px-2 py-0.5 rounded-md w-fit">{user.SquadMember?.role}</span>
                                        </div>
                                    </div>
                                    <div className="w-14 sm:w-24 text-right text-xs sm:text-base text-orange-500 font-extrabold flex items-center justify-end gap-1 sm:gap-1.5 shrink-0">
                                        <Flame size={14} className="shrink-0" fill="currentColor" /> {user.streak || 0}
                                    </div>
                                    <div className="w-16 sm:w-24 text-right text-xs sm:text-base text-text-primary font-mono font-bold tracking-tight shrink-0">{user.xp?.toLocaleString() || 0}</div>
                                </div>
                            );
                        })}
                    </div>
                </GlassCard>
            );
        }

        return (
            <div className="space-y-8">
                <div className="flex flex-col sm:flex-row gap-4">
                    <button
                        onClick={() => setShowCreateSquadModal(true)}
                        className="flex-1 py-4 bg-accent text-accent-contrast font-bold rounded-[24px] hover:scale-[1.02] flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-accent/20"
                    >
                        <PlusCircle size={20} className="shrink-0" /> <span>Crear Grupo</span>
                    </button>
                    <button
                        onClick={() => setShowJoinSquadModal(true)}
                        className="flex-1 py-4 bg-black/5 dark:bg-white/5 text-text-primary font-bold rounded-[24px] hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                        <Hash size={20} className="shrink-0" /> <span>Unirse a Grupo</span>
                    </button>
                </div>

                <GlassCard className="glass p-6 sm:p-8 rounded-[32px] border-none ring-1 ring-black/5 dark:ring-white/10">
                    <h3 className="text-2xl font-extrabold text-text-primary mb-6">Mis Grupos</h3>
                    {mySquads.length === 0 ? (
                        <div className="text-center py-12 px-4 sm:px-6 bg-black/5 dark:bg-white/5 rounded-[24px]">
                            <Shield size={48} className="mx-auto mb-4 text-text-muted opacity-50" />
                            <p className="text-lg font-bold text-text-primary">No perteneces a ningún grupo</p>
                            <p className="text-sm font-medium text-text-secondary mt-2 max-w-xs mx-auto">Crea uno o únete para competir con tus amigos.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {mySquads.map((squad) => (
                                <div
                                    key={squad.id}
                                    onClick={() => loadSquadLeaderboard(squad.id)}
                                    className="flex items-center justify-between p-4 rounded-[24px] bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer group"
                                >
                                    <div className="flex items-center gap-4 min-w-0">
                                        <div className="w-14 h-14 bg-accent/10 rounded-[18px] flex items-center justify-center text-accent shrink-0 group-hover:scale-105 transition-transform">
                                            <Shield size={28} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-bold text-lg text-text-primary truncate">{squad.name}</p>
                                            <p className="text-sm font-medium text-text-secondary truncate mt-0.5">{squad.description || 'Sin descripción'}</p>
                                        </div>
                                    </div>
                                    <ChevronRight size={24} className="text-text-muted group-hover:text-text-primary transition-colors shrink-0" />
                                </div>
                            ))}
                        </div>
                    )}
                </GlassCard>
            </div>
        );
    };

    return (
        <div className="w-full max-w-7xl mx-auto px-4 pt-6 pb-28 md:pb-8 animate-[fade-in_0.5s_ease-out]">
            <React.Suspense fallback={null}>
                <SocialTourGuide />
            </React.Suspense>

            {/* --- Modales --- */}
            {deleteConfirmation.isOpen && (
                <ConfirmationModal
                    message="¿Seguro que quieres eliminar a este amigo de tu lista?"
                    onConfirm={confirmDeleteFriend}
                    onCancel={() => setDeleteConfirmation({ isOpen: false, friendId: null })}
                    confirmText="Eliminar amigo"
                    cancelText="Cancelar"
                    isLoading={isDeleting}
                />
            )}

            {leaveSquadConfirmation.isOpen && (
                <ConfirmationModal
                    message="¿Seguro que quieres abandonar este grupo?"
                    onConfirm={confirmLeaveSquad}
                    onCancel={() => setLeaveSquadConfirmation({ isOpen: false, squadId: null })}
                    confirmText="Abandonar"
                    cancelText="Cancelar"
                    isLoading={isLeavingSquad}
                />
            )}

            {deleteSquadConfirmation.isOpen && (
                <ConfirmationModal
                    message="¿Seguro que quieres eliminar este grupo permanentemente? Esta acción no se puede deshacer."
                    onConfirm={confirmDeleteSquad}
                    onCancel={() => setDeleteSquadConfirmation({ isOpen: false, squadId: null })}
                    confirmText="Eliminar Grupo"
                    cancelText="Cancelar"
                    isLoading={isDeletingSquad}
                />
            )}

            {showTermsModal && <StoryTermsModal onAccept={handleAcceptTerms} onReject={handleRejectTerms} />}
            {showUploadModal && <UploadStoryModal onClose={() => setShowUploadModal(false)} onUpload={handleUploadStory} isUploading={isUploadingStory} />}
            
            {/* Visor de Historias */}
            {viewingStoryUserId && (
                <React.Suspense fallback={null}>
                    <StoryViewer userId={viewingStoryUserId} onClose={() => setViewingStoryUserId(null)} />
                </React.Suspense>
            )}

            {/* Modal Crear Grupo */}
            {showCreateSquadModal && (
                <ModalPortal>
                    <div className="fixed inset-0 z-[70] flex flex-col justify-end sm:justify-center items-center bg-black/60 backdrop-blur-md sm:p-4 animate-[fade-in_0.2s_ease-out]">
                        <div className="absolute inset-0" onClick={() => setShowCreateSquadModal(false)} />
                        <GlassCard className="glass w-full max-w-md p-6 sm:p-8 relative z-10 animate-[slide-up_0.3s_ease-out] sm:animate-[scale-in_0.2s_ease-out] rounded-t-[32px] sm:rounded-[32px] rounded-b-none pb-[calc(max(env(safe-area-inset-bottom,0px),24px)+24px)] sm:pb-8 shadow-2xl border-none ring-1 ring-black/5 dark:ring-white/10 bg-bg-primary">
                            <div className="w-12 h-1.5 bg-black/10 dark:bg-white/10 rounded-full mx-auto mb-6 sm:hidden" />
                            <LiquidGlassCloseButton onClick={() => setShowCreateSquadModal(false)} className="hidden sm:inline-flex absolute top-6 right-6" />
                            
                            <div className="w-16 h-16 bg-accent/10 rounded-[20px] flex items-center justify-center mb-6 text-accent ring-2 ring-accent/30 mx-auto">
                                <Shield size={32} />
                            </div>
                            
                            <h3 className="text-2xl font-bold text-text-primary mb-6 text-center">Crear Grupo</h3>
                            
                            <form noValidate onSubmit={handleCreateSquad} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-bold text-text-secondary mb-2 px-1">Nombre del Grupo</label>
                                    <input type="text" maxLength={50} value={squadForm.name} onChange={e => setSquadForm({ ...squadForm, name: e.target.value })} className={baseInputClasses} placeholder="Escribe el nombre" />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-text-secondary mb-2 px-1">Descripción (Opcional)</label>
                                    <input type="text" maxLength={100} value={squadForm.description} onChange={e => setSquadForm({ ...squadForm, description: e.target.value })} className={baseInputClasses} placeholder="¿De qué trata este grupo?" />
                                </div>
                                <button type="submit" disabled={!squadForm.name.trim()} className="w-full bg-accent text-accent-contrast font-bold py-4 rounded-[20px] hover:scale-[1.02] active:scale-95 disabled:opacity-50 transition-all mt-4 shadow-lg shadow-accent/20">Crear Grupo</button>
                            </form>
                        </GlassCard>
                    </div>
                </ModalPortal>
            )}

            {/* Modal Unirse a Grupo */}
            {showJoinSquadModal && (
                <ModalPortal>
                    <div className="fixed inset-0 z-[70] flex flex-col justify-end sm:justify-center items-center bg-black/60 backdrop-blur-md sm:p-4 animate-[fade-in_0.2s_ease-out]">
                        <div className="absolute inset-0" onClick={() => setShowJoinSquadModal(false)} />
                        <GlassCard className="glass w-full max-w-md p-6 sm:p-8 relative z-10 animate-[slide-up_0.3s_ease-out] sm:animate-[scale-in_0.2s_ease-out] rounded-t-[32px] sm:rounded-[32px] rounded-b-none pb-[calc(max(env(safe-area-inset-bottom,0px),24px)+24px)] sm:pb-8 shadow-2xl border-none ring-1 ring-black/5 dark:ring-white/10 bg-bg-primary">
                            <div className="w-12 h-1.5 bg-black/10 dark:bg-white/10 rounded-full mx-auto mb-6 sm:hidden" />
                            <LiquidGlassCloseButton onClick={() => setShowJoinSquadModal(false)} className="hidden sm:inline-flex absolute top-6 right-6" />
                            
                            <div className="w-16 h-16 bg-accent/10 rounded-[20px] flex items-center justify-center mb-6 text-accent ring-2 ring-accent/30 mx-auto">
                                <Hash size={32} />
                            </div>

                            <h3 className="text-2xl font-bold text-text-primary mb-6 text-center">Unirse a un Grupo</h3>
                            
                            <form noValidate onSubmit={handleJoinSquad} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-bold text-text-secondary mb-2 px-1">Código de Invitación</label>
                                    <input type="text" placeholder="Ej: A1B2C3D4" value={squadForm.invite_code} onChange={e => setSquadForm({ ...squadForm, invite_code: e.target.value.toUpperCase() })} className={`${baseInputClasses} font-mono uppercase tracking-widest text-center text-lg`} />
                                </div>
                                <button type="submit" disabled={!squadForm.invite_code.trim()} className="w-full bg-accent text-accent-contrast font-bold py-4 rounded-[20px] hover:scale-[1.02] active:scale-95 disabled:opacity-50 transition-all mt-4 shadow-lg shadow-accent/20">Unirse</button>
                            </form>
                        </GlassCard>
                    </div>
                </ModalPortal>
            )}

            {/* --- Header --- */}
            <header className="mb-8 max-w-3xl mx-auto w-full">
                <div className="flex justify-between items-end">
                    <div>
                        <div className="hidden md:flex items-center gap-3">
                            <h1 className="text-3xl md:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-text-primary to-text-secondary tracking-tight">
                                Comunidad
                            </h1>
                        </div>
                        <p className="text-text-secondary text-sm sm:text-base font-medium mt-2">Conecta y compite con otros atletas</p>
                    </div>
                </div>
            </header>

            {/* Banner de Estado de Privacidad */}
            <PrivacyBanner
                privacy={userProfile?.is_public_profile ? 'public' : 'private'}
                onNavigate={() => setView('settings', { highlight: 'social_privacy' })}
            />

            {/* Aviso claro: qué mantiene marcada Comunidad y cómo quitarlo */}
            {(() => {
                const safeVisibleStories = Array.isArray(visibleStories) ? visibleStories : [];
                const pendingRequestsCount = socialRequests?.received?.length || 0;
                const unseenCount = safeVisibleStories.filter(s =>
                    s && (s.hasUnseen !== undefined ? s.hasUnseen : s.items?.some(item => !item.viewed))
                ).length;
                const firstUnseenUserId = safeVisibleStories.find(s =>
                    s && (s.hasUnseen !== undefined ? s.hasUnseen : s.items?.some(item => !item.viewed))
                )?.userId ?? null;

                if (pendingRequestsCount === 0 && unseenCount === 0) return null;

                return (
                    <GlassCard className="glass max-w-3xl mx-auto w-full rounded-[24px] p-4 sm:p-5 mb-6 border border-accent/35 shadow-sm">
                        <div className="flex items-start gap-2.5 mb-3">
                            <span className="mt-1.5 w-2.5 h-2.5 rounded-full bg-accent shrink-0 shadow-[0_0_8px_var(--color-accent)]" />
                            <div>
                                <h2 className="text-sm sm:text-base font-extrabold text-text-primary leading-tight">
                                    Pendiente en Comunidad
                                </h2>
                                <p className="text-xs text-text-secondary font-medium mt-0.5">
                                    Completa esto para quitar el aviso de la barra:
                                </p>
                            </div>
                        </div>

                        <div className="space-y-2">
                            {pendingRequestsCount > 0 && (
                                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] px-3.5 py-2.5">
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs sm:text-sm font-bold text-text-primary">
                                            {pendingRequestsCount}{' '}
                                            {pendingRequestsCount === 1
                                                ? 'solicitud de amistad pendiente'
                                                : 'solicitudes de amistad pendientes'}
                                        </p>
                                        <p className="text-[11px] text-text-secondary">
                                            Acéptala o recházala en Solicitudes.
                                        </p>
                                    </div>
                                    {activeTab !== 'requests' ? (
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => changeTab('requests')}
                                            className="rounded-full text-xs font-extrabold px-3.5 py-1.5 shrink-0"
                                        >
                                            Ver solicitudes
                                        </Button>
                                    ) : (
                                        <span className="px-3 py-1 rounded-full bg-accent/15 text-accent border border-accent/30 text-[11px] font-extrabold shrink-0">
                                            Responde abajo
                                        </span>
                                    )}
                                </div>
                            )}

                            {unseenCount > 0 && firstUnseenUserId != null && (
                                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] px-3.5 py-2.5">
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs sm:text-sm font-bold text-text-primary">
                                            {unseenCount}{' '}
                                            {unseenCount === 1
                                                ? 'historia nueva sin ver'
                                                : 'historias nuevas sin ver'}
                                        </p>
                                        <p className="text-[11px] text-text-secondary">
                                            Ábrela para marcarla como vista.
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => setViewingStoryUserId(firstUnseenUserId)}
                                        className="rounded-full text-xs font-extrabold px-3.5 py-1.5 shrink-0"
                                    >
                                        Ver historias
                                    </Button>
                                </div>
                            )}
                        </div>
                    </GlassCard>
                );
            })()}

            {/* --- Carrusel de Historias --- */}
            {(() => {
                const safeVisibleStories = Array.isArray(visibleStories) ? visibleStories : [];
                const unseenCount = safeVisibleStories.filter(s =>
                    s && (s.hasUnseen !== undefined ? s.hasUnseen : s.items?.some(item => !item.viewed))
                ).length;
                const firstTargetUserId =
                    safeVisibleStories.find(s => s && (s.hasUnseen !== undefined ? s.hasUnseen : s.items?.some(item => !item.viewed)))?.userId
                    ?? (Array.isArray(myStories) && myStories.length > 0 ? userProfile?.id : safeVisibleStories[0]?.userId);

                return (
                    <section
                        id="social-stories"
                        className={`mb-8 max-w-3xl mx-auto rounded-[24px] p-3 transition-all ${
                            unseenCount > 0
                                ? 'bg-gradient-to-r from-accent/15 via-accent/5 to-transparent border border-accent/35 shadow-sm shadow-accent/15'
                                : 'bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/5'
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 px-1.5 mb-2.5">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${unseenCount > 0 ? 'bg-accent animate-pulse' : 'bg-text-muted opacity-50'}`} />
                                <span className="text-xs font-extrabold uppercase tracking-wider text-text-primary truncate">
                                    Historias
                                </span>
                            </div>
                            {unseenCount > 0 && firstTargetUserId != null && (
                                <button
                                    type="button"
                                    onClick={() => setViewingStoryUserId(firstTargetUserId)}
                                    className="px-2.5 py-0.5 rounded-full bg-accent text-accent-contrast text-[10px] font-black uppercase tracking-wider shadow-sm hover:brightness-110 active:scale-95 transition-all shrink-0"
                                >
                                    {unseenCount} {unseenCount === 1 ? 'nueva • Ver' : 'nuevas • Ver'}
                                </button>
                            )}
                        </div>
                        <div className="overflow-x-auto no-scrollbar pb-1 pt-1 mask-linear-fade">
                            <div className="flex items-start gap-4 px-1">
                    {/* Mi Historia / Subir */}
                    {(() => {
                        const nowTs = Date.now();
                        const hasOwnActiveStory = Array.isArray(myStories) && myStories.some((s) => s && (!s.expiresAt || Date.parse(s.expiresAt) > nowTs));
                        return (
                            <StoryBubble
                                user={{
                                    ...userProfile,
                                    avatar: getFullImageUrl(userProfile?.profile_image_url || userProfile?.avatar)
                                }}
                                isMe={true}
                                hasStories={hasOwnActiveStory}
                                hasUnseen={hasOwnActiveStory}
                                onClick={handleMyStoryClick}
                                onAdd={initiateStoryUpload}
                            />
                        );
                    })()}

                    {/* Historias de Amigos */}
                    {safeVisibleStories.map(storyUser => {
                        if (!storyUser) return null;
                        const rawUser = storyUser.user || storyUser;
                        const username = storyUser.username || rawUser.username || 'Usuario';
                        const avatarPath = storyUser.profile_image_url || rawUser.profile_image_url || storyUser.avatar || rawUser.avatar;
                        const hasUnseen = storyUser.hasUnseen !== undefined
                            ? storyUser.hasUnseen
                            : storyUser.items?.some(item => !item.viewed);
                        const fullAvatarUrl = getFullImageUrl(avatarPath);

                        return (
                            <StoryBubble
                                key={storyUser.userId}
                                user={{
                                    ...rawUser,
                                    ...storyUser,
                                    username: username,
                                    avatar: fullAvatarUrl,
                                    profile_image_url: fullAvatarUrl,
                                    role: rawUser.role || storyUser.role,
                                    trainer_id: rawUser.trainer_id || storyUser.trainer_id,
                                    is_in_asesoria: rawUser.is_in_asesoria || storyUser.is_in_asesoria,
                                    isAdmin: rawUser.isAdmin || storyUser.isAdmin,
                                    isTrainer: rawUser.isTrainer || storyUser.isTrainer
                                }}
                                isMe={false}
                                hasStories={true}
                                hasUnseen={hasUnseen}
                                onClick={() => setViewingStoryUserId(storyUser.userId)}
                            />
                        );
                    })}
                            </div>
                        </div>
                    </section>
                );
            })()}

            {/* --- Pestañas Horizontales Deslizables Liquid Glass --- */}
            <div className="mb-8">
                <GlassSegmentedTabs
                    id="social-tabs"
                    scrollable
                    ariaLabel="Secciones sociales"
                    value={activeTab}
                    onChange={changeTab}
                    items={[
                        { value: 'feed', label: 'Muro', icon: Activity },
                        { value: 'leaderboard', label: 'Ranking', icon: Trophy },
                        { value: 'friends', label: 'Amigos', icon: Users },
                        { value: 'squads', label: 'Grupos', icon: Shield },
                        { value: 'requests', label: 'Solicitudes', icon: UserPlus, badge: socialRequests?.received?.length || 0 },
                        { value: 'search', label: 'Buscar', icon: Search },
                    ]}
                />
            </div>

            {/* --- Contenido Principal --- */}
            <div className="min-h-[400px] max-w-3xl mx-auto w-full">
                {activeTab === 'feed' && (
                    <ViewErrorBoundary viewName="Muro de Comunidad">
                        <Feed setView={setView} visibleStories={visibleStories} myStories={myStories} />
                    </ViewErrorBoundary>
                )}
                {activeTab === 'leaderboard' && renderLeaderboard()}
                {activeTab === 'friends' && renderFriends()}
                {activeTab === 'squads' && renderSquads()}
                {activeTab === 'requests' && renderRequests()}
                {activeTab === 'search' && renderSearch()}
            </div>
        </div>
    );
}
