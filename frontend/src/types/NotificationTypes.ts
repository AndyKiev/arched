

export interface Notification {
    id: number;
    type: 'success' | 'error' | 'warning' | 'info';
    content: string;
    timestamp: string;
    read: boolean;
}

export interface NotificationContextType {
    notifications: Notification[];
    unreadCount: number;
    addNotification: (type: 'success' | 'error' | 'warning' | 'info', content: string) => void;
    markAsRead: (id: number) => void;
    deleteNotification: (id: number) => void;
    markAllAsRead: () => void;
    clearAll: () => void;
}