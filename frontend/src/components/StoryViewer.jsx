import ModalPortal from './ModalPortal';
/* frontend/src/components/StoryViewer.jsx */
import React, { useState, useEffect, useRef, useCallback, useMemo, useLayoutEffect } from 'react';
import { Heart, Download, Loader2, ImageOff, Volume2, VolumeX, Trash2, ChevronLeft, Film } from 'lucide-react';
import { LiquidGlassCloseButton } from './LiquidGlassBackButton';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import UserAvatar from './UserAvatar';
import ConfirmationModal from './ConfirmationModal';
import { decideSmartStoryFit, captureVideoAmbientBackdrop } from '../utils/storyMedia';

const DEFAULT_STORY_DURATION = 5000;

// Configuración de puerto
const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
const SERVER_URL = API_URL.replace('/api', '');

// --- Subcomponente: Lista de Likes (Bottom Sheet con Drag-to-dismiss) ---
const LikesListModal = ({ likes, onClose }) => {
  const safeLikes = Array.isArray(likes) ? likes : [];
  const [isClosing, setIsClosing] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const listRef = useRef(null);
  const touchStartY = useRef(0);
  const touchStartX = useRef(0);

  const handleTouchStart = (e) => {
    e.stopPropagation();
    touchStartY.current = e.touches[0].clientY;
    touchStartX.current = e.touches[0].clientX;
  };

  const triggerClose = (e) => {
    if (e) e.stopPropagation();
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 220);
  };

  const handleTouchMove = (e) => {
    e.stopPropagation();
    const currentY = e.touches[0].clientY;
    const currentX = e.touches[0].clientX;
    const diffY = currentY - touchStartY.current;
    const diffX = Math.abs(currentX - touchStartX.current);

    // Si está en el tope de la lista y arrastra hacia abajo
    if (diffY > 0 && (!listRef.current || listRef.current.scrollTop <= 0) && diffY > diffX) {
      setDragY(diffY);
      setIsDragging(true);
    }
  };

  const handleTouchEnd = (e) => {
    e.stopPropagation();
    const touchEndY = e.changedTouches[0].clientY;
    const diffY = touchEndY - touchStartY.current;

    setIsDragging(false);

    if (diffY > 60 && (!listRef.current || listRef.current.scrollTop <= 0)) {
      triggerClose(e);
    } else {
      setDragY(0);
    }
  };

  return (
    <div
      data-no-modal-swipe="true"
      className={`absolute inset-x-0 bottom-0 max-h-[80vh] h-[65vh] z-[70] bg-bg-secondary dark:bg-[#18181b] rounded-t-[32px] border-t border-black/10 dark:border-white/10 flex flex-col shadow-2xl overflow-hidden ${isClosing ? 'animate-slide-out' : 'animate-slide-in'}`}
      style={{
        transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
        transition: isDragging ? 'none' : 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)'
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Grabber */}
      <div className="w-12 h-1.5 bg-black/20 dark:bg-white/20 rounded-full mx-auto mt-3 mb-1 shrink-0 cursor-grab" />

      {/* Header */}
      <div className="p-4 px-5 border-b border-black/5 dark:border-white/10 flex items-center justify-between bg-bg-secondary dark:bg-[#18181b] z-10 shrink-0">
        <div className="flex items-center gap-2">
          <Heart size={20} className="text-red-500 fill-current" />
          <h3 className="font-black text-base sm:text-lg text-text-primary">Me gusta ({safeLikes.length})</h3>
        </div>
        <LiquidGlassCloseButton onClick={triggerClose} ariaLabel="Cerrar" />
      </div>

      {/* Lista */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1.5 custom-scrollbar overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {safeLikes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-12 text-text-secondary opacity-60">
            <Heart size={44} className="mb-2" />
            <p className="text-sm font-medium">Aún no hay me gusta</p>
          </div>
        ) : (
          safeLikes.map((user) => (
            <div key={user.userId || user.id || user.username} className="flex items-center gap-3 p-2.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-2xl transition-colors">
              <UserAvatar
                user={{
                  ...user,
                  profile_image_url: user.avatar || user.profile_image_url
                }}
                size={10}
                showRoleRing={true}
                className="w-10 h-10 shadow-sm"
              />
              <span className="font-bold text-sm text-text-primary">{user.username}</span>
              <Heart size={16} className="ml-auto text-red-500 fill-current" />
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// --- Subcomponente: Animación de Corazones y Avatares Flotantes ---
const FloatingHearts = ({ active }) => {
  const [items, setItems] = useState([]);

  const featuredUsers = useMemo(() => {
    if (!Array.isArray(active) || active.length === 0) return [];
    const shuffled = [...active];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, 3);
  }, [active]);

  useEffect(() => {
    if (!Array.isArray(active) || active.length === 0) return;

    const interval = setInterval(() => {
      const id = Date.now();
      const startLeft = Math.random() * 20 + 70;
      const duration = 2.5 + Math.random() * 1.5;
      const wobble = Math.random() * 20 - 10;
      const showAvatar = featuredUsers.length > 0 && Math.random() > 0.5;

      let newItem = {
        id,
        left: startLeft,
        duration,
        wobble,
        type: 'heart'
      };

      if (showAvatar) {
        const randomUser = featuredUsers[Math.floor(Math.random() * featuredUsers.length)];
        newItem.type = 'avatar';
        newItem.avatar = randomUser.avatar || randomUser.profile_image_url;
      }

      setItems((prev) => [...prev, newItem]);

      setTimeout(() => {
        setItems((prev) => prev.filter((i) => i.id !== id));
      }, duration * 1000);
    }, 500);

    return () => clearInterval(interval);
  }, [active, featuredUsers]);

  return (
    <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden">
            <style>
                {`
                @keyframes floatUpWithWobble {
                    0% { transform: translateY(0) translateX(0) scale(0.5); opacity: 0; }
                    10% { opacity: 1; transform: translateY(-50px) translateX(5px) scale(1.1); }
                    50% { transform: translateY(-250px) translateX(-15px) scale(1); }
                    100% { transform: translateY(-600px) translateX(10px) scale(0.8); opacity: 0; }
                }
                `}
            </style>
            {items.map((item) =>
      <div
        key={item.id}
        className="absolute bottom-16 flex flex-col items-center"
        style={{
          left: `${item.left}%`,
          animation: `floatUpWithWobble ${item.duration}s ease-out forwards`,
          marginLeft: `${item.wobble}px`
        }}>
        
                    {item.type === 'avatar' && item.avatar ?
        <div className="w-8 h-8 rounded-full overflow-hidden border border-white/50 shadow-md">
                            <img
            src={item.avatar.startsWith('http') ? item.avatar : `${SERVER_URL}${item.avatar}`}
            className="w-full h-full object-cover"
            alt="" />
          
                        </div> :

        <Heart size={30} className="text-accent fill-accent opacity-90 drop-shadow-md" />
        }
                </div>
      )}
        </div>);

};

const StoryViewer = ({ userId, onClose }) => {
  const { 
    stories,
    myStories,
    userProfile,
    markStoryAsViewed,
    likeStory,
    deleteMyStory
   } = useAppStore(useShallow(state => ({ stories: state.stories, myStories: state.myStories, userProfile: state.userProfile, markStoryAsViewed: state.markStoryAsViewed, likeStory: state.likeStory, deleteMyStory: state.deleteMyStory })));

  const [viewingUserId, setViewingUserId] = useState(userId);
  useEffect(() => {
    setViewingUserId(userId);
  }, [userId]);

  const isMyStory = userProfile?.id != null && String(viewingUserId) === String(userProfile.id);
  const [isClosingStory, setIsClosingStory] = useState(false);

  const getFullImageUrl = useCallback((path) => {
    if (!path) return null;
    if (path.startsWith('http')) return path;
    if (path.startsWith('blob:')) return path;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${SERVER_URL}${cleanPath}`;
  }, []);

  const isFreshItem = useCallback((item) => {
    const expiry = item?.expires_at || item?.expiresAt;
    if (!expiry) return true;
    return new Date(expiry).getTime() > Date.now();
  }, []);

  // Cola ordenada de usuarios con historias activas: primero mis historias (si hay) y luego comunidad
  const storyQueue = useMemo(() => {
    const list = [];
    const ownItems = (Array.isArray(myStories) ? myStories : []).filter(isFreshItem);
    if (ownItems.length > 0 && userProfile?.id != null) {
      list.push({ userId: userProfile.id, isMe: true, items: ownItems });
    }
    for (const group of Array.isArray(stories) ? stories : []) {
      if (!group || group.userId == null) continue;
      if (userProfile?.id != null && String(group.userId) === String(userProfile.id)) continue;
      const items = (group.items || []).filter(isFreshItem);
      if (items.length > 0) {
        list.push({ userId: group.userId, isMe: false, items });
      }
    }
    return list;
  }, [myStories, stories, userProfile?.id, isFreshItem]);

  const storyData = useMemo(() => {
    if (isMyStory) {
      return {
        userId: userProfile?.id,
        username: userProfile?.username || 'Yo',
        avatar: getFullImageUrl(userProfile?.profile_image_url || userProfile?.avatar),
        items: myStories,
        user: userProfile
      };
    }

    const group = stories.find((s) => String(s.userId) === String(viewingUserId));
    if (!group) return null;

    const rawUser = group.user || group;
    return {
      userId: group.userId,
      username: group.username || rawUser.username || 'Usuario',
      avatar: getFullImageUrl(group.profile_image_url || rawUser.profile_image_url || group.avatar || rawUser.avatar),
      items: group.items || [],
      user: {
        ...rawUser,
        username: group.username || rawUser.username || 'Usuario',
        profile_image_url: group.profile_image_url || rawUser.profile_image_url || group.avatar || rawUser.avatar,
        role: rawUser.role || group.role,
        trainer_id: rawUser.trainer_id || group.trainer_id,
        is_in_asesoria: rawUser.is_in_asesoria || group.is_in_asesoria,
        isAdmin: rawUser.isAdmin || group.isAdmin,
        isTrainer: rawUser.isTrainer || group.isTrainer
      }
    };
  }, [viewingUserId, isMyStory, stories, myStories, userProfile, getFullImageUrl]);

  const activeStories = useMemo(() => {
    const validStories = (storyData?.items || []).filter((item) => {
      const expiry = item.expires_at || item.expiresAt;
      if (!expiry) return true;
      return new Date(expiry) > new Date();
    });

    const uniqueStories = [];
    const seenIds = new Set();
    for (const story of validStories) {
      const id = String(story.id);
      if (!seenIds.has(id)) {
        seenIds.add(id);
        uniqueStories.push(story);
      }
    }
    return uniqueStories;
  }, [storyData]);

  const getInitialIndex = () => {
    const idx = activeStories.findIndex((s) => !s.viewed && !isMyStory);
    return idx !== -1 ? idx : 0;
  };

  const [currentIndex, setCurrentIndex] = useState(() => getInitialIndex());

  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [mediaLoaded, setMediaLoaded] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [mediaFit, setMediaFit] = useState('contain');
  const [videoAmbientBg, setVideoAmbientBg] = useState(null);
  const [isMuted, setIsMuted] = useState(true);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLikeAnimating, setIsLikeAnimating] = useState(false);
  const [showLikesList, setShowLikesList] = useState(false);

  const videoRef = useRef(null);
  const animationFrameRef = useRef(null);
  const startTimeRef = useRef(null);
  const pausedTimeRef = useRef(0);
  const pressStartTimeRef = useRef(0);
  const touchStartY = useRef(0);
  const touchStartX = useRef(0);

  useEffect(() => {
    if (currentIndex >= activeStories.length && activeStories.length > 0) {
      setCurrentIndex(Math.max(0, activeStories.length - 1));
    }
  }, [activeStories.length, currentIndex]);

  const currentStory = activeStories[currentIndex];
  const nextStory = activeStories[currentIndex + 1];

  const isVideo = useMemo(() => {
    if (!currentStory) return false;
    const type = currentStory.type || '';
    const url = currentStory.url || '';
    return type.startsWith('video') || url.match(/\.(mp4|mov|webm|mkv|m4v)$/i);
  }, [currentStory]);

  const isHDR = currentStory?.isHDR === true || currentStory?.isHDR === 'true';

  const getTimeAgo = (item) => {
    if (!item) return '';
    let dateVal = item.created_at || item.createdAt || item.date || item.timestamp;
    if (!dateVal && (item.expiresAt || item.expires_at)) {
      const expiryDate = new Date(item.expiresAt || item.expires_at);
      dateVal = new Date(expiryDate.getTime() - 86400000);
    }
    if (!dateVal) return '';
    const date = new Date(dateVal);
    if (isNaN(date.getTime())) return '';
    const now = Date.now();
    const diffMs = now - date.getTime();
    if (diffMs < 0) return '0 seg';
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    if (diffSecs < 60) return `${diffSecs} seg`;
    if (diffMins < 60) return `${diffMins} min`;
    if (diffHours < 24) return `${diffHours} h`;
    return `${diffDays} d`;
  };

  const animateAndClose = useCallback(() => {
    setIsClosingStory(true);
    setTimeout(() => {
      onClose();
    }, 280);
  }, [onClose]);

  const currentQueueIndex = useMemo(
    () => storyQueue.findIndex((g) => String(g.userId) === String(viewingUserId)),
    [storyQueue, viewingUserId]
  );

  const goToNextUser = useCallback(() => {
    if (currentQueueIndex !== -1 && currentQueueIndex < storyQueue.length - 1) {
      const nextGroup = storyQueue[currentQueueIndex + 1];
      const firstUnviewed = nextGroup.isMe
        ? 0
        : nextGroup.items.findIndex((s) => !s.viewed);
      setViewingUserId(nextGroup.userId);
      setCurrentIndex(firstUnviewed !== -1 ? firstUnviewed : 0);
      return true;
    }
    animateAndClose();
    return false;
  }, [currentQueueIndex, storyQueue, animateAndClose]);

  const goToPrevUser = useCallback((startAtLast = false) => {
    if (currentQueueIndex > 0) {
      const prevGroup = storyQueue[currentQueueIndex - 1];
      setViewingUserId(prevGroup.userId);
      setCurrentIndex(startAtLast ? Math.max(0, prevGroup.items.length - 1) : 0);
      return true;
    }
    return false;
  }, [currentQueueIndex, storyQueue]);

  const goToNext = useCallback(() => {
    if (currentIndex < activeStories.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      goToNextUser();
    }
  }, [currentIndex, activeStories.length, goToNextUser]);

  const goToPrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    } else {
      goToPrevUser(true);
    }
  }, [currentIndex, goToPrevUser]);

  useLayoutEffect(() => {
    setProgress(0);
    setIsPaused(false);
    setMediaLoaded(false);
    setMediaError(false);
    setMediaFit('contain');
    setVideoAmbientBg(null);
    setShowLikesList(false);
    startTimeRef.current = null;
    pausedTimeRef.current = 0;
  }, [currentIndex, viewingUserId]);

  useEffect(() => {
    const safetyTimeout = setTimeout(() => {
      if (!mediaLoaded && !mediaError) {
        setMediaLoaded(true);
      }
    }, 8000);
    return () => clearTimeout(safetyTimeout);
  }, [currentIndex, mediaLoaded, mediaError]);

  // --- CONTROL DE VIDEO (Play/Pause) ---
  useEffect(() => {
    if (isVideo && videoRef.current) {
      if (isPaused || showDeleteConfirm || showLikesList) {
        videoRef.current.pause();
      } else {
        const playPromise = videoRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {

            // Ignoramos errores de autoplay
          });}
      }
    }
  }, [isPaused, isVideo, showDeleteConfirm, showLikesList, mediaLoaded]);

  // --- TIMER PRINCIPAL ---
  useEffect(() => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);

    if (isPaused || !mediaLoaded && !mediaError || showDeleteConfirm || showLikesList) {
      return;
    }

    const animate = () => {
      let shouldContinue = true;

      if (isVideo) {
        if (videoRef.current && !videoRef.current.paused && !videoRef.current.ended && videoRef.current.duration > 0) {
          const current = videoRef.current.currentTime;
          const duration = videoRef.current.duration;
          const percentage = current / duration * 100;

          setProgress(percentage);

          if (percentage > 99 || duration - current < 0.2 || videoRef.current.ended) {
            shouldContinue = false;
            goToNext();
          }
        }
      } else {
        if (!startTimeRef.current) {
          startTimeRef.current = Date.now();
        }

        const now = Date.now();
        const timeElapsedInThisSegment = now - startTimeRef.current;
        const totalTimeElapsed = timeElapsedInThisSegment + pausedTimeRef.current;
        const newProgress = Math.min(totalTimeElapsed / DEFAULT_STORY_DURATION * 100, 100);

        setProgress(newProgress);

        if (newProgress >= 100) {
          shouldContinue = false;
          goToNext();
        }
      }

      if (shouldContinue) {
        animationFrameRef.current = requestAnimationFrame(animate);
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isPaused, mediaLoaded, mediaError, isVideo, showDeleteConfirm, showLikesList, goToNext]);

  const handleVideoLoadedMetadata = (e) => {
    const video = e?.currentTarget;
    if (video?.videoWidth && video?.videoHeight) {
      setMediaFit(decideSmartStoryFit(video.videoWidth, video.videoHeight));
    }
    setMediaLoaded(true);
  };

  const handleVideoLoadedData = (e) => {
    const video = e?.currentTarget;
    if (video?.videoWidth && video?.videoHeight) {
      const fit = decideSmartStoryFit(video.videoWidth, video.videoHeight);
      if (fit === 'contain' && !videoAmbientBg) {
        const backdrop = captureVideoAmbientBackdrop(video);
        if (backdrop) setVideoAmbientBg(backdrop);
      }
    }
  };

  const handleVideoCanPlay = () => {
    if (videoRef.current && !isPaused && !showDeleteConfirm && !showLikesList) {
      videoRef.current.play().catch(() => {});
    }
  };

  const [dragY, setDragY] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Bloqueo total de scroll en el body para evitar que el fondo se mueva o descoloque el visor
  useEffect(() => {
    const origOverflow = document.body.style.overflow;
    const origHtmlOverflow = document.documentElement.style.overflow;
    const origTouchAction = document.body.style.touchAction;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    return () => {
      document.body.style.overflow = origOverflow;
      document.documentElement.style.overflow = origHtmlOverflow;
      document.body.style.touchAction = origTouchAction;
    };
  }, []);

  const handleTouchStart = (e) => {
    if (showLikesList || showDeleteConfirm) return;
    touchStartY.current = e.touches[0].clientY;
    touchStartX.current = e.touches[0].clientX;
    handlePauseStart();
  };

  const handleTouchMove = (e) => {
    if (showLikesList || showDeleteConfirm) return;
    const currentY = e.touches[0].clientY;
    const currentX = e.touches[0].clientX;
    const deltaY = currentY - touchStartY.current;
    const deltaX = currentX - touchStartX.current;

    if (Math.abs(deltaX) > 10 && Math.abs(deltaX) > Math.abs(deltaY) * 1.1) {
      // Deslizar horizontal para cambiar de persona
      setDragX(deltaX * 0.45);
      setDragY(0);
      setIsDragging(true);
    } else if (Math.abs(deltaY) > 8 && Math.abs(deltaY) > Math.abs(deltaX)) {
      setDragX(0);
      if (deltaY > 0) {
        // Deslizar hacia abajo: sigue el dedo suavemente para cerrar
        setDragY(deltaY);
        setIsDragging(true);
      } else if (isMyStory && deltaY < 0) {
        // Deslizar hacia arriba en mi historia: abre likes
        setDragY(deltaY * 0.35);
        setIsDragging(true);
      }
    }
  };

  const handleTouchEnd = (e, action) => {
    if (showLikesList || showDeleteConfirm) return;
    const touchEndY = e.changedTouches[0].clientY;
    const touchEndX = e.changedTouches[0].clientX;

    const diffY = touchEndY - touchStartY.current;
    const rawDiffX = touchEndX - touchStartX.current;
    const diffX = Math.abs(rawDiffX);

    setIsDragging(false);

    // Deslizar horizontal izquierda/derecha (> 55px) para ir de una persona a otra
    if (diffX > 55 && diffX > Math.abs(diffY)) {
      setDragX(0);
      setDragY(0);
      setIsPaused(false);
      if (e && e.cancelable) e.preventDefault();
      if (rawDiffX < 0) {
        goToNextUser();
      } else if (!goToPrevUser(false) && currentIndex > 0) {
        goToPrev();
      }
      return;
    }

    // Deslizar abajo para cerrar (> 70px)
    if (diffY > 70 && diffX < 80) {
      setDragX(0);
      animateAndClose();
      return;
    }

    // Deslizar arriba para ver likes (< -50px)
    if (diffY < -50 && diffX < 80) {
      setDragX(0);
      setDragY(0);
      if (isMyStory) {
        handleOpenLikesList(e);
      } else {
        handlePauseEnd(e, action);
      }
      return;
    }

    // Volver a posición normal
    setDragX(0);
    setDragY(0);
    handlePauseEnd(e, action);
  };

  const handlePauseStart = () => {
    pressStartTimeRef.current = Date.now();
    if (!isPaused && (mediaLoaded || mediaError)) {
      setIsPaused(true);
      if (!isVideo && startTimeRef.current) {
        const now = Date.now();
        pausedTimeRef.current += now - startTimeRef.current;
        startTimeRef.current = null;
      }
      if (isVideo && videoRef.current) {
        videoRef.current.pause();
      }
    }
  };

  const handlePauseEnd = (e, action) => {
    if (e && e.cancelable) e.preventDefault();
    if (!showDeleteConfirm && !showLikesList) {
      setIsPaused(false);
      const duration = Date.now() - pressStartTimeRef.current;
      if (duration < 200) {
        if (action === 'prev') goToPrev();
        if (action === 'next') goToNext();
      }
    }
  };

  const handleMouseLeave = () => {
    if (isPaused) setIsPaused(false);
  };

  // --- SOLUCIÓN: MARCAR COMO VISTA ---
  useEffect(() => {
    // Solo marcamos como vista si el usuario realmente la está viendo en pantalla (mediaLoaded)
    if (currentStory && !currentStory.viewed && mediaLoaded) {
      markStoryAsViewed(viewingUserId, currentStory.id);
    }
  }, [currentIndex, currentStory, mediaLoaded, markStoryAsViewed, viewingUserId]);

  const handleDownload = async (e) => {
    e.stopPropagation();
    const url = getFullImageUrl(currentStory?.url);
    if (!url) return;
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `story-${storyData.username}-${Date.now()}.${isVideo ? 'mp4' : 'jpg'}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Error descargando:", error);
    }
  };

  const handleDeleteClick = (e) => {
    e.stopPropagation();
    setIsPaused(true);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    if (currentStory) {
      setIsDeleting(true);
      await deleteMyStory(currentStory.id);
      setIsDeleting(false);
      setShowDeleteConfirm(false);
      setIsPaused(false);
      if (activeStories.length <= 1) {
        animateAndClose();
      }
    }
  };

  const cancelDelete = () => {
    setShowDeleteConfirm(false);
    setIsPaused(false);
    startTimeRef.current = Date.now();
  };

  const handleLike = (e) => {
    e.stopPropagation();
    setIsLikeAnimating(true);
    setTimeout(() => setIsLikeAnimating(false), 300);
    likeStory(storyData.userId, currentStory.id);
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    setIsMuted(!isMuted);
  };

  const handleOpenLikesList = (e) => {
    if (e) e.stopPropagation();
    setIsPaused(true);
    setShowLikesList(true);
  };

  const handleCloseLikesList = (e) => {
    if (e) e.stopPropagation();
    setShowLikesList(false);
    setIsPaused(false);
    startTimeRef.current = Date.now();
  };

  // --- UI: ESTADO "NO HAY HISTORIAS" MEJORADO ---
  if (!storyData || activeStories.length === 0) {
    return <ModalPortal disableSwipeToClose={true}>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-sm animate-fade-in !pt-[calc(1rem+var(--safe-top))] !pb-[calc(1rem+var(--safe-bottom))]">
        <div className="w-full max-w-sm bg-bg-secondary/90 border border-white/10 rounded-2xl p-8 flex flex-col items-center justify-center text-center shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-accent/20 rounded-full blur-[50px] pointer-events-none" />

            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6 border border-white/5 relative z-10">
                <Film size={40} className="text-accent drop-shadow-[0_0_10px_rgba(var(--accent-rgb),0.5)]" />
            </div>

            <h3 className="text-2xl font-bold text-white mb-2 relative z-10">
                Sin Historias
            </h3>
            
            <p className="text-text-secondary text-sm mb-8 relative z-10 leading-relaxed">
                No hay historias disponibles para ver en este momento.<br />
                ¡Vuelve más tarde o sube la tuya!
            </p>

            <button
            onClick={animateAndClose}
            className="w-full py-3.5 px-6 bg-accent hover:bg-accent/90 text-accent-contrast font-bold rounded-xl transition-all transform active:scale-[0.98] shadow-lg shadow-accent/20 relative z-10">
            
                Volver al Feed
            </button>
        </div>
      </div></ModalPortal>;

  }

  const currentMediaUrl = getFullImageUrl(currentStory?.url);
  const nextMediaUrl = nextStory ? getFullImageUrl(nextStory?.url) : null;
  const isNextVideo = nextStory && (nextStory.type?.startsWith('video') || nextStory.url?.match(/\.(mp4|mov|webm)$/i));

  const hdrStyles = isHDR ? {
    dynamicRangeLimit: 'high',
    filter: 'none'
  } : {};

  const hasLikes = Array.isArray(currentStory?.likes) && currentStory.likes.length > 0;
  const likesCount = Array.isArray(currentStory?.likes) ? currentStory.likes.length : typeof currentStory?.likes === 'number' ? currentStory.likes : 0;

  return <ModalPortal disableSwipeToClose={true}>
    <div className={`fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center pt-[var(--safe-top,env(safe-area-inset-top,0px))] pb-[var(--safe-bottom,env(safe-area-inset-bottom,0px))] md:p-4 ${isClosingStory ? 'animate-slide-out' : 'animate-fade-in'}`}>
      <style>
        {`
          @keyframes slideInUp {
            from { transform: translateY(100%); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
          @keyframes slideOutDown {
            from { transform: translateY(0); opacity: 1; }
            to { transform: translateY(100%); opacity: 0; }
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: scale(0.95); }
            to { opacity: 1; transform: scale(1); }
          }
          .animate-slide-in { animation: slideInUp 0.3s ease-out forwards; }
          .animate-slide-out { animation: slideOutDown 0.3s ease-in forwards; }
          .animate-fade-in { animation: fadeIn 0.2s ease-out forwards; }
        `}
      </style>

      <div className="absolute inset-0" onClick={animateAndClose} />

      <div
        className={`relative w-full flex-1 min-h-0 max-w-[460px] md:flex-none md:w-[420px] md:h-[85vh] md:max-h-[900px] bg-black rounded-[22px] md:rounded-2xl overflow-hidden shadow-2xl flex flex-col select-none touch-none ${
          isDragging ? 'transition-none' : 'transition-transform duration-200 ease-out'
        }`}
        style={{
          transform: (dragX !== 0 || dragY !== 0) ? `translate3d(${dragX}px, ${dragY}px, 0)` : undefined,
          opacity: dragY > 0 ? Math.max(0.3, 1 - dragY / 500) : 1
        }}
        onClick={(e) => e.stopPropagation()}>
        
        {/* Barras de Progreso (dentro del marco redondeado, bajo el notch) */}
        <div className="absolute top-0 left-0 right-0 z-30 flex gap-1 px-3 pt-3 pb-2 bg-gradient-to-b from-black/60 to-transparent">
          {activeStories.map((item, index) => {
            const isPast = index < currentIndex;
            const isCurrent = index === currentIndex;

            return (
              <div key={item.id} className="h-0.5 flex-1 bg-white/30 rounded-full overflow-hidden shadow-sm">
                <div
                  className="h-full bg-white ease-linear"
                  style={{
                    width: isPast ? '100%' :
                    isCurrent ? `${progress}%` : '0%'
                  }} />
                
              </div>);

          })}
        </div>

        {/* Header Usuario */}
        <div className="absolute top-6 left-0 right-0 z-50 flex items-center justify-between px-4 pt-1">
          <div className="flex items-center gap-3">
            <UserAvatar
              user={isMyStory ? userProfile : (storyData.user || userProfile)}
              size={10}
              showRoleRing={true}
              className="w-10 h-10 shadow-md"
            />
            
            <div className="flex flex-col drop-shadow-md">
              <span className="text-white font-bold text-sm cursor-default" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
                  {storyData.username} {isMyStory && '(Tú)'}
              </span>
              <span className="text-white text-xs font-medium opacity-90" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
                  {getTimeAgo(currentStory)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
              {isVideo &&
            <button onClick={toggleMute} className="p-2 text-white hover:bg-white/10 rounded-full transition drop-shadow-md outline-none focus:outline-none">
                      {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                  </button>
            }

              {isMyStory &&
            <>
                    <button onClick={handleDeleteClick} className="p-2 text-white hover:bg-red-500/20 hover:text-red-400 rounded-full transition drop-shadow-md outline-none focus:outline-none">
                        <Trash2 size={24} style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))' }} />
                    </button>
                    <button onClick={handleDownload} className="p-2 text-white hover:bg-white/10 rounded-full transition drop-shadow-md outline-none focus:outline-none">
                        <Download size={24} style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))' }} />
                    </button>
                  </>
            }
              <LiquidGlassCloseButton onClick={animateAndClose} tone="dark" />
          </div>
        </div>

        {/* Controladores Táctiles (Invisibles) con soporte de Swipe */}
        <div className="absolute inset-0 z-20 flex">
          <div
            className="w-1/3 h-full cursor-pointer"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={(e) => handleTouchEnd(e, 'prev')}
            onMouseDown={handlePauseStart}
            onMouseUp={(e) => handlePauseEnd(e, 'prev')}
            onMouseLeave={handleMouseLeave}
            style={{ touchAction: 'none' }} />
          
          <div
            className="w-2/3 h-full cursor-pointer"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={(e) => handleTouchEnd(e, 'next')}
            onMouseDown={handlePauseStart}
            onMouseUp={(e) => handlePauseEnd(e, 'next')}
            onMouseLeave={handleMouseLeave}
            style={{ touchAction: 'none' }} />
          
        </div>

        {/* --- Media (Imagen o Video) --- */}
        <div className="flex-1 flex items-center justify-center bg-black relative w-full h-full z-10">
          {/* Spinner SOLO si no hay media cargada */}
          {!mediaLoaded && !mediaError &&
          <div className="absolute inset-0 flex items-center justify-center z-0">
                  <Loader2 className="text-white/50 animate-spin" size={48} />
              </div>
          }
          
          {mediaError ?
          <div className="flex flex-col items-center justify-center text-white/50 gap-2">
                <ImageOff size={48} />
                <p className="text-xs">No se pudo cargar el contenido</p>
             </div> :

          currentMediaUrl && (
          isVideo ?
          <>
            {mediaFit === 'contain' && videoAmbientBg && (
              <img
                src={videoAmbientBg}
                alt=""
                aria-hidden="true"
                className={`absolute inset-0 w-full h-full object-cover blur-2xl scale-110 brightness-75 pointer-events-none transition-opacity duration-300 ${mediaLoaded ? 'opacity-60' : 'opacity-0'}`}
              />
            )}
            <video
              ref={videoRef}
              key={currentStory.id}
              src={currentMediaUrl}
              className={`relative z-10 w-full h-full ${mediaFit === 'cover' ? 'object-cover' : 'object-contain'} transition-opacity duration-300 ${mediaLoaded ? 'opacity-100' : 'opacity-0'}`}
              playsInline
              webkit-playsinline="true"
              autoPlay
              preload="auto"
              muted={isMuted}
              onLoadedMetadata={handleVideoLoadedMetadata}
              onLoadedData={handleVideoLoadedData}
              onCanPlay={handleVideoCanPlay}
              onError={(e) => {
                console.error("Video Error:", e.nativeEvent);
                setMediaError(true);
                setMediaLoaded(true);
              }}
              style={hdrStyles}
            />
          </> :

          <>
            <img
              src={currentMediaUrl}
              alt=""
              aria-hidden="true"
              className={`absolute inset-0 w-full h-full object-cover blur-2xl scale-110 brightness-75 pointer-events-none transition-opacity duration-300 ${mediaLoaded ? 'opacity-60' : 'opacity-0'}`}
              style={hdrStyles}
            />
            <img
              key={currentStory.id}
              src={currentMediaUrl}
              alt="Story"
              className={`relative z-10 w-full h-full object-contain transition-opacity duration-300 ${mediaLoaded ? 'opacity-100' : 'opacity-0'}`}
              onLoad={(e) => {
                const img = e?.currentTarget;
                if (img?.naturalWidth && img?.naturalHeight) {
                  setMediaFit(decideSmartStoryFit(img.naturalWidth, img.naturalHeight));
                }
                setMediaLoaded(true);
              }}
              onError={() => {setMediaError(true);setMediaLoaded(true);}}
              style={hdrStyles}
            />
          </>)



          }

          {/* Precarga del siguiente elemento */}
          {nextMediaUrl && (
          isNextVideo ?
          <video src={nextMediaUrl} preload="metadata" className="hidden" /> :

          <img src={nextMediaUrl} alt="preload" className="hidden" />)

          }
        </div>

        {/* --- Animación Corazones y Avatares Flotantes (Si hay likes y soy yo) --- */}
        {isMyStory && hasLikes && <FloatingHearts active={currentStory.likes} />}

        {/* --- Modal de Lista de Likes --- */}
        {showLikesList && (
          <>
            <div
              data-no-modal-swipe="true"
              className="absolute inset-0 z-[65] bg-black/35"
              onClick={handleCloseLikesList}
              onTouchStart={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
            />
            <LikesListModal
              likes={currentStory.likes || []}
              onClose={handleCloseLikesList}
            />
          </>
        )}

        {/* --- Modal de Confirmación --- */}
        {showDeleteConfirm &&
        <ConfirmationModal
          message="¿Eliminar esta historia? Esta acción no se puede deshacer."
          onConfirm={confirmDelete}
          onCancel={cancelDelete}
          confirmText="Eliminar"
          cancelText="Cancelar"
          isLoading={isDeleting} />

        }

        {/* Footer */}
        {!isMyStory &&
        <div className="absolute bottom-0 left-0 right-0 z-30 p-5 bg-gradient-to-t from-black/65 to-transparent pb-6">
              <div className="flex items-center justify-end">
                  <button
              onClick={handleLike}
              className={`p-3 rounded-full transition-all duration-300 drop-shadow-md z-40 outline-none focus:outline-none 
                          ${currentStory?.isLiked ? 'text-accent' : 'text-white'}
                          ${isLikeAnimating ? 'scale-125' : 'active:scale-90 hover:scale-110'}
                      `}>
              
                      <Heart
                size={32}
                fill={currentStory?.isLiked ? "currentColor" : "none"}
                style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))' }} />
              
                  </button>
              </div>
          </div>
        }
        
        {isMyStory &&
        <div className="absolute bottom-0 left-0 right-0 z-50 p-5 bg-gradient-to-t from-black/65 to-transparent pb-6 pointer-events-none">
              <div className="flex items-center justify-center gap-2 text-white/90 drop-shadow-md pointer-events-auto">
                  <button
              onClick={handleOpenLikesList}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={(e) => handleTouchEnd(e)}
              className="text-sm font-medium outline-none focus:outline-none animate-pulse"
              style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
              
                      {likesCount} {likesCount === 1 ? 'Me gusta' : 'Me gusta'}
                      <span className="block text-[10px] opacity-70 font-normal">Desliza para ver</span>
                  </button>
              </div>
          </div>
        }
      </div>
    </div></ModalPortal>;

};

export default StoryViewer;
