/* frontend/src/services/reportService.js */
import apiClient from './apiClient';
import { collectWebReportTelemetry } from '../utils/reportTelemetry';

// Enviar un nuevo reporte (Usuario) con soporte para imágenes
export const createBugReport = async (category, subject, description, images = []) => {
    const deviceInfo = collectWebReportTelemetry();

    // Usamos FormData para permitir la subida de archivos
    const formData = new FormData();
    formData.append('category', category);
    formData.append('subject', subject);
    formData.append('description', description);
    // Convertimos el objeto de info técnica a string para enviarlo en el FormData
    formData.append('deviceInfo', JSON.stringify(deviceInfo));

    // Añadimos cada imagen a la petición
    images.forEach((image) => {
        formData.append('images', image);
    });

    return await apiClient('/reports', {
        method: 'POST',
        body: formData
    });
};

// Obtener todos los reportes (Admin)
export const getBugReports = async () => {
    return await apiClient('/admin/reports');
};

// Actualizar estado, prioridad y respuesta al usuario de un reporte (Admin)
export const updateBugReportStatus = async (id, { status, priority, adminNote, notifyUser = true }) => {
    return await apiClient(`/admin/reports/${id}`, {
        method: 'PATCH',
        body: { status, priority, adminNote, notifyUser },
        queueWhenOffline: false
    });
};

// Eliminar permanentemente un reporte y sus capturas (Admin)
export const deleteBugReport = async (id) => {
    return await apiClient(`/admin/reports/${id}`, {
        method: 'DELETE',
        queueWhenOffline: false
    });
};