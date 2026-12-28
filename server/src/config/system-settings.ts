export const DEFAULT_SYSTEM_SETTINGS = [
  {
    key: 'delivery.buffer_minutes',
    value: 30,
    description: 'Safety buffer added to delivery estimates.',
  },
  {
    key: 'delivery.fallback_speed_kmh',
    value: 25,
    description: 'Conservative fallback speed used when OpenRouteService is unavailable.',
  },
  {
    key: 'delivery.today_cutoff',
    value: '18:00',
    description: 'Ethiopia local time cutoff for same-day delivery.',
  },
  {
    key: 'notifications.retention_days',
    value: 90,
    description: 'Days before in-app notifications are purged.',
  },
] as const;

export const SYSTEM_SETTING_KEYS = {
  deliveryBufferMinutes: 'delivery.buffer_minutes',
  deliveryFallbackSpeedKmh: 'delivery.fallback_speed_kmh',
  deliveryTodayCutoff: 'delivery.today_cutoff',
  notificationRetentionDays: 'notifications.retention_days',
} as const;
