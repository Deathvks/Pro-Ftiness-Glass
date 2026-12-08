import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CapgoInAppReview } from '@capgo/capacitor-in-app-review';
import useAppStore from '../store/useAppStore';
import AppRatingModal from './AppRatingModal';
import { getMyRating } from '../services/ratingService';

const DAY_MS = 24 * 60 * 60 * 1000;
const INITIAL_DELAY_MS = 5 * DAY_MS;
const PROMPT_COOLDOWN_MS = 14 * DAY_MS;
const SESSION_WARMUP_MS = 45 * 1000;

const GlobalRatingPrompt = ({ userProfile, canShow = true }) => {
    const [showWebModal, setShowWebModal] = useState(false);
    const workoutCount = useAppStore((state) => (Array.isArray(state.workoutLog) ? state.workoutLog.length : 0));

    useEffect(() => {
        const userId = userProfile?.id;
        const registeredAt = Date.parse(userProfile?.created_at || userProfile?.createdAt || '');
        if (!userId || !Number.isFinite(registeredAt) || !canShow || workoutCount < 1) return undefined;

        let timeoutId;
        let sessionTimerId;
        let isCancelled = false;
        const ratedKey = `has_rated_app_${userId}`;
        const lastPromptKey = `last_rating_prompt_time_${userId}`;

        if (localStorage.getItem(ratedKey) === 'true') return undefined;

        const scheduleCheck = () => {
            if (isCancelled) return;
            const eligibleAt = registeredAt + INITIAL_DELAY_MS;
            const untilEligible = eligibleAt - Date.now();
            if (untilEligible > 0) {
                timeoutId = setTimeout(scheduleCheck, Math.min(untilEligible, 2147483647));
                return;
            }

            const lastPrompt = Number(localStorage.getItem(lastPromptKey) || 0);
            const cooldownRemaining = lastPrompt + PROMPT_COOLDOWN_MS - Date.now();
            if (lastPrompt && cooldownRemaining > 0) {
                timeoutId = setTimeout(scheduleCheck, Math.min(cooldownRemaining, 2147483647));
                return;
            }

            // Esperar un tiempo mínimo de sesión activa para no interrumpir nada más abrir la app
            sessionTimerId = setTimeout(async () => {
                if (isCancelled) return;

                try {
                    const savedRating = await getMyRating();
                    if (isCancelled) return;
                    if (savedRating?.rating > 0) {
                        localStorage.setItem(ratedKey, 'true');
                        return;
                    }
                } catch (error) {
                    console.warn('No se pudo comprobar la valoración guardada:', error);
                }

                if (isCancelled) return;

                localStorage.setItem(lastPromptKey, String(Date.now()));

                if (Capacitor.isNativePlatform()) {
                    try {
                        await CapgoInAppReview.requestReview();
                        if (!isCancelled) localStorage.setItem(ratedKey, 'true');
                    } catch (error) {
                        console.error('InAppReview error:', error);
                        if (!isCancelled) setShowWebModal(true);
                    }
                    return;
                }

                setShowWebModal(true);
            }, SESSION_WARMUP_MS);
        };

        scheduleCheck();
        return () => {
            isCancelled = true;
            if (timeoutId) clearTimeout(timeoutId);
            if (sessionTimerId) clearTimeout(sessionTimerId);
        };
    }, [userProfile?.id, userProfile?.created_at, userProfile?.createdAt, canShow, workoutCount]);

    const handleCloseModal = () => {
        if (userProfile?.id) {
            try {
                localStorage.setItem(`last_rating_prompt_time_${userProfile.id}`, String(Date.now()));
            } catch { /* ignore */ }
        }
        setShowWebModal(false);
    };

    return (
        <AppRatingModal
            visible={showWebModal}
            userId={userProfile?.id}
            onClose={handleCloseModal}
        />
    );
};

export default GlobalRatingPrompt;
