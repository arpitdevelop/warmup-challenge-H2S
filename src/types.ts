export interface MealInfo {
  meal: string;
  ingredients: string[];
  prepTime: string;
  estimatedCost: number;
  substitutions: string[];
  instructions?: string[]; // Optional additional field for dynamic interactive steps
}

export interface BudgetAnalysis {
  estimatedTotalCost: number;
  budgetProvided: number;
  withinBudget: boolean;
  message: string;
}

export interface MealPlanResponse {
  breakfast: MealInfo;
  lunch: MealInfo;
  dinner: MealInfo;
  groceryList: string[];
  budgetAnalysis: BudgetAnalysis;
}

export interface UserPreferences {
  budget: number;
  diet: string;
  ingredients: string;
  skill: string;
  time: string;
  schedule: string;
  people: number;
}
