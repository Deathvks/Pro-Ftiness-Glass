import { Bell, Bug, ClipboardCheck, Clock, Cloud, Inbox, Mail, Monitor, Newspaper, Server, ShieldAlert, Star, UserCheck, Users } from 'lucide-react';

export const ADMIN_SECTIONS = [
  { id: 'users', label: 'Usuarios', icon: Users },
  { id: 'trainers', label: 'Entrenadores', icon: UserCheck },
  { id: 'server', label: 'Servidor', icon: Server },
  { id: 'retention', label: 'Retención 72h', icon: Clock },
  { id: 'reports', label: 'Reportes', icon: Bug },
  { id: 'exercises', label: 'Ejercicios', icon: Monitor },
  { id: 'ratings', label: 'Valoraciones', icon: Star },
  { id: 'notifications', label: 'Notificaciones', icon: Bell },
  { id: 'emails', label: 'Correos', icon: Mail },
  { id: 'inbox', label: 'Bandeja', icon: Inbox },
  { id: 'notificationTests', label: 'Pruebas Push/Email', icon: ClipboardCheck },
  { id: 'uploads', label: 'Subidas', icon: Cloud },
  { id: 'news', label: 'Noticias', icon: Newspaper },
  { id: 'security', label: 'Ciberseguridad', icon: ShieldAlert, danger: true },
];
