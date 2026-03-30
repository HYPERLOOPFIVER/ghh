export const Colors = {
  primary: '#FFFFFF',
  primaryDark: '#E4E4E7',
  primaryLight: 'rgba(255, 255, 255, 0.2)',
  primaryFaded: 'rgba(255, 255, 255, 0.1)',

  accent: '#10B981',
  accentLight: 'rgba(16, 185, 129, 0.2)',
  accentDark: '#059669',

  secondary: '#3B82F6',
  secondaryLight: 'rgba(59, 130, 246, 0.2)',

  background: '#000000',
  surface: 'rgba(255, 255, 255, 0.08)',
  surfaceAlt: 'rgba(255, 255, 255, 0.04)',

  text: '#FFFFFF',
  textSecondary: '#A1A1AA',
  textTertiary: '#71717A',
  textInverse: '#000000',

  border: 'rgba(255, 255, 255, 0.15)',
  borderLight: 'rgba(255, 255, 255, 0.05)',

  error: '#EF4444',
  errorLight: 'rgba(239, 68, 68, 0.2)',
  warning: '#F59E0B',
  warningLight: 'rgba(245, 158, 11, 0.2)',
  success: '#10B981',
  successLight: 'rgba(16, 185, 129, 0.2)',
  info: '#3B82F6',
  infoLight: 'rgba(59, 130, 246, 0.2)',

  overlay: 'rgba(0, 0, 0, 0.7)',
  shadow: '#000000',

  // Status colors
  statusPending: '#F59E0B',
  statusAccepted: '#3B82F6',
  statusCompleted: '#10B981',
  statusCancelled: '#EF4444',
  statusRejected: '#DC2626',
  statusPaymentPending: '#8B5CF6',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  xxxxl: 40,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
};

export const FontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
  xxxl: 28,
  display: 32,
};

export const FontWeight = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  extrabold: '800' as const,
};

export const Shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 8,
  },
};

export const getStatusColor = (status: string) => {
  switch (status) {
    case 'payment_pending':
      return Colors.statusPaymentPending;
    case 'pending':
      return Colors.statusPending;
    case 'accepted':
      return Colors.statusAccepted;
    case 'completed':
      return Colors.statusCompleted;
    case 'cancelled':
      return Colors.statusCancelled;
    case 'rejected':
      return Colors.statusRejected;
    default:
      return Colors.textTertiary;
  }
};

export const getStatusLabel = (status: string) => {
  switch (status) {
    case 'payment_pending':
      return 'Payment Pending';
    case 'pending':
      return 'Pending Approval';
    case 'accepted':
      return 'Confirmed';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'rejected':
      return 'Rejected';
    default:
      return status;
  }
};
