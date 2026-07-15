import { createContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { Notification, NotificationContextType } from '../../types/NotificationTypes.ts';

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);

    // Load from session storage
    useEffect(() => {
        const stored = JSON.parse(sessionStorage.getItem('persisted-notifications') || '[]');
        setNotifications(stored);
        setUnreadCount(stored.filter((n: Notification) => !n.read).length);
    }, []);

    // Save to session storage
    useEffect(() => {
        sessionStorage.setItem('persisted-notifications', JSON.stringify(notifications));
    }, [notifications]);

    const addNotification = (type: 'success' | 'error' | 'warning' | 'info', content: string) => {
        const newNotification: Notification = {
            id: Date.now(),
            type,
            content,
            timestamp: new Date().toISOString(),
            read: false
        };

        setNotifications(prev => {
            const updated = [newNotification, ...prev];
            setUnreadCount(updated.filter(n => !n.read).length);
            return updated;
        });
    };

    const markAsRead = (id: number) => {
        setNotifications(prev =>
            prev.map(n => n.id === id ? { ...n, read: true } : n)
        );
        setUnreadCount(prev => prev - 1);
    };

    const deleteNotification = (id: number) => {
        setNotifications(prev => {
            const updated = prev.filter(n => n.id !== id);
            setUnreadCount(updated.filter(n => !n.read).length);
            return updated;
        });
    };

    const markAllAsRead = () => {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        setUnreadCount(0);
    };

    const clearAll = () => {
        setNotifications([]);
        setUnreadCount(0);
    };

    return (
        <NotificationContext.Provider value={{
            notifications,
            unreadCount,
            addNotification,
            markAsRead,
            deleteNotification,
            markAllAsRead,
            clearAll
        }}>
            {children}
        </NotificationContext.Provider>
    );
};

export { NotificationContext };