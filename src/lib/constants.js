export const PLAN_YEAR = 2027;

export const COLORS = {
  sun: '#FFD43B',
  coral: '#FF8A75',
  mint: '#3DD9BC',
  grape: '#B49CFF',
  rose: '#FFA3C7',
  sky: '#7CCBFF',
  lime: '#C8F26B',
  tangerine: '#FFB05C',
};

export const COLOR_KEYS = Object.keys(COLORS);

export const GOAL_CATEGORIES = [
  { id: 'career', label: 'Career', icon: 'Briefcase', color: 'grape' },
  { id: 'health', label: 'Health', icon: 'HeartPulse', color: 'coral' },
  { id: 'learning', label: 'Learning', icon: 'GraduationCap', color: 'sky' },
  { id: 'finance', label: 'Finance', icon: 'PiggyBank', color: 'mint' },
  { id: 'personal', label: 'Personal', icon: 'Sparkles', color: 'sun' },
  { id: 'relationships', label: 'Relationships', icon: 'Users', color: 'rose' },
  { id: 'adventure', label: 'Adventure', icon: 'Compass', color: 'tangerine' },
  { id: 'creative', label: 'Creative', icon: 'Palette', color: 'lime' },
];

export const GOAL_CATEGORY_IDS = GOAL_CATEGORIES.map((category) => category.id);

export function getGoalCategory(id) {
  return GOAL_CATEGORIES.find((category) => category.id === id) ?? GOAL_CATEGORIES[4];
}

export const HABIT_ICONS = [
  { name: 'BookOpen', label: 'Reading' },
  { name: 'Dumbbell', label: 'Fitness' },
  { name: 'Droplets', label: 'Water' },
  { name: 'Moon', label: 'Sleep' },
  { name: 'Salad', label: 'Nourishment' },
  { name: 'Footprints', label: 'Walking' },
  { name: 'PenLine', label: 'Journaling' },
  { name: 'Brain', label: 'Mindfulness' },
  { name: 'Sun', label: 'Morning' },
  { name: 'HeartPulse', label: 'Health' },
  { name: 'Music', label: 'Music' },
  { name: 'Code', label: 'Coding' },
  { name: 'Leaf', label: 'Nature' },
  { name: 'Wallet', label: 'Saving' },
  { name: 'Languages', label: 'Language' },
  { name: 'Bike', label: 'Cycling' },
];

export const HABIT_ICON_NAMES = HABIT_ICONS.map((icon) => icon.name);

export const EXPENSE_CATEGORIES = [
  { id: 'food', label: 'Food & Dining', icon: 'Utensils', color: 'coral' },
  { id: 'groceries', label: 'Groceries', icon: 'ShoppingBasket', color: 'lime' },
  { id: 'transport', label: 'Transport', icon: 'Bus', color: 'sky' },
  { id: 'housing', label: 'Housing & Rent', icon: 'Home', color: 'grape' },
  { id: 'utilities', label: 'Bills & Utilities', icon: 'Zap', color: 'sun' },
  { id: 'shopping', label: 'Shopping', icon: 'ShoppingBag', color: 'rose' },
  { id: 'health', label: 'Health & Fitness', icon: 'HeartPulse', color: 'mint' },
  { id: 'fun', label: 'Entertainment', icon: 'Clapperboard', color: 'tangerine' },
  { id: 'learning', label: 'Learning', icon: 'GraduationCap', color: 'sky' },
  { id: 'other-expense', label: 'Other', icon: 'Shapes', color: 'rose' },
];

export const INCOME_CATEGORIES = [
  { id: 'salary', label: 'Salary', icon: 'Briefcase', color: 'mint' },
  { id: 'freelance', label: 'Freelance', icon: 'Laptop', color: 'grape' },
  { id: 'investments', label: 'Investments', icon: 'TrendingUp', color: 'sun' },
  { id: 'gifts', label: 'Gifts', icon: 'Gift', color: 'rose' },
  { id: 'other-income', label: 'Other income', icon: 'CirclePlus', color: 'sky' },
];

export const EXPENSE_CATEGORY_IDS = EXPENSE_CATEGORIES.map((category) => category.id);
export const INCOME_CATEGORY_IDS = INCOME_CATEGORIES.map((category) => category.id);

export const TRANSACTION_TYPES = ['expense', 'income'];

export function getTxnCategories(type) {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function getTxnCategory(type, id) {
  const list = getTxnCategories(type);
  return (
    list.find((category) => category.id === id) ?? {
      id,
      label: typeof id === 'string' && id ? id.replace(/-/g, ' ') : 'Other',
      icon: 'Shapes',
      color: 'rose',
    }
  );
}

export const PRIORITIES = [
  { id: 'high', label: 'High', color: 'coral' },
  { id: 'medium', label: 'Medium', color: 'sun' },
  { id: 'low', label: 'Low', color: 'sky' },
];

export const PRIORITY_IDS = PRIORITIES.map((priority) => priority.id);

export function getPriority(id) {
  return PRIORITIES.find((priority) => priority.id === id) ?? PRIORITIES[1];
}

export const CURRENCIES = [
  { code: 'INR', symbol: '₹', locale: 'en-IN', label: 'Indian Rupee', digits: 2 },
  { code: 'USD', symbol: '$', locale: 'en-US', label: 'US Dollar', digits: 2 },
  { code: 'EUR', symbol: '€', locale: 'de-DE', label: 'Euro', digits: 2 },
  { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'British Pound', digits: 2 },
  { code: 'AED', symbol: 'د.إ', locale: 'en-AE', label: 'UAE Dirham', digits: 2 },
  { code: 'SGD', symbol: 'S$', locale: 'en-SG', label: 'Singapore Dollar', digits: 2 },
  { code: 'AUD', symbol: 'A$', locale: 'en-AU', label: 'Australian Dollar', digits: 2 },
  { code: 'CAD', symbol: 'C$', locale: 'en-CA', label: 'Canadian Dollar', digits: 2 },
  { code: 'JPY', symbol: '¥', locale: 'ja-JP', label: 'Japanese Yen', digits: 0 },
];

export const CURRENCY_CODES = CURRENCIES.map((currency) => currency.code);

export function getCurrency(code) {
  return CURRENCIES.find((currency) => currency.code === code) ?? CURRENCIES[0];
}

export const DEFAULT_SETTINGS = { name: '', currency: 'INR' };

export const STORAGE_KEYS = {
  data: 'daymark:data:v1',
  theme: 'daymark:theme',
  sidebar: 'daymark:sidebar-collapsed',
  sampleDismissed: 'daymark:starter-dismissed',
  sync: 'daymark:sync:v1',
};

export const LIMITS = {
  goals: 1000,
  tasks: 5000,
  habits: 200,
  transactions: 10000,
  milestonesPerGoal: 100,
  checkinsPerHabit: 5000,
  backupBytes: 5 * 1024 * 1024,
};
