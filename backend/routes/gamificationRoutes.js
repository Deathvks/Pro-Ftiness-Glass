import express from 'express';
import { getChallengesForUser } from '../services/challengeService.js';
import { claimActivationBonus, getActivationState } from '../services/activationService.js';
import { getMonthlyRecap } from '../services/monthlyRecapService.js';
import authenticateToken from '../middleware/authenticateToken.js';
import models from '../models/index.js';

const { XpLog } = models;

const router = express.Router();

router.get('/challenges', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId || req.user.id;
        const challenges = await getChallengesForUser(userId);
        res.json(challenges);
    } catch (error) {
        console.error('Error fetching challenges:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

router.get('/activation', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId || req.user.id;
        const data = await getActivationState(userId);
        if (!data) return res.status(404).json({ error: 'Usuario no encontrado' });
        res.json(data);
    } catch (error) {
        console.error('Error fetching activation state:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

router.post('/activation/claim', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId || req.user.id;
        const result = await claimActivationBonus(userId);
        if (result.status !== 200) {
            return res.status(result.status).json({ error: result.error, alreadyClaimed: result.alreadyClaimed });
        }
        res.json(result);
    } catch (error) {
        console.error('Error claiming activation bonus:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

router.get('/monthly-recap', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId || req.user.id;
        const month = typeof req.query.month === 'string' ? req.query.month.trim() : null;
        const recap = await getMonthlyRecap(userId, month);
        if (!recap) return res.status(404).json({ error: 'Usuario no encontrado' });
        res.json(recap);
    } catch (error) {
        console.error('Error fetching monthly recap:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

router.get('/xp-history', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId || req.user.id;
        const limit = parseInt(req.query.limit, 10) || 50;
        
        const logs = await XpLog.findAll({
            where: { user_id: userId },
            order: [
                ['created_at', 'DESC'],
                ['id', 'DESC']
            ],
            limit: limit
        });
        
        res.json(logs);
    } catch (error) {
        console.error('Error fetching XP history:', error);
        res.status(500).json({ error: 'Error interno del servidor al obtener historial de XP' });
    }
});

export default router;
