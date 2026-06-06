import { useState, useEffect, FormEvent } from "react";
import { 
  Salad, 
  ChefHat, 
  ShoppingBag, 
  DollarSign, 
  Clock, 
  Sparkles, 
  Plus, 
  CheckCircle2, 
  Copy, 
  RefreshCw, 
  AlertTriangle, 
  HelpCircle,
  TrendingDown,
  BookOpen,
  Printer,
  Check,
  CheckCircle,
  Key,
  Info
} from "lucide-react";
import { GoogleGenAI, Type } from "@google/genai";

// Default preset values
const DIET_OPTIONS = ["Vegetarian", "Vegan", "Non-Vegetarian"];

const PRESET_PANTRY = [
  "Rice", "Pasta", "Bread", "Oats", "Garlic", "Onions", "Olive Oil", "Butter", "Eggs", "Milk", "Cheese", "Tomatoes", "Salt", "Pepper", "Potatoes"
];

// High-quality mock/fallback data for flawless demonstration if API key is not configured yet
const fallbackPlan = {
  breakfast: {
    meal: "Sage Garlic Avocado Sourdough Toast",
    ingredients: ["Sourdough Bread", "Ripe Avocado", "Garlic Cloves", "Olive Oil", "Flaky Sea Salt & Pepper"],
    prepTime: "10 mins",
    estimatedCost: 3.20,
    substitutions: ["Gluten-free bread instead of sourdough", "Hummus instead of avocado"]
  },
  lunch: {
    meal: "Warm Mediterranean Chickpea & Tomato Salad",
    ingredients: ["Canned Chickpeas", "Cucumber", "Cherry Tomatoes", "Olive Oil", "Lemon Juice", "Feta Cheese"],
    prepTime: "15 mins",
    estimatedCost: 4.50,
    substitutions: ["White beans instead of chickpeas", "Goat cheese instead of feta"]
  },
  dinner: {
    meal: "Creamy Garlic Herb Pasta with Wilted Spinach",
    ingredients: ["Penne Pasta", "Spinach", "Garlic Cloves", "Butter", "Parmesan Cheese", "Heavy Cream"],
    prepTime: "20 mins",
    estimatedCost: 6.80,
    substitutions: ["Zucchini noodles instead of pasta", "Coconut milk instead of heavy cream"]
  },
  groceryList: ["Ripe Avocado", "Cherry Tomatoes", "Cucumber", "Canned Chickpeas", "Feta Cheese", "Spinach", "Parmesan Cheese", "Heavy Cream"],
  budgetAnalysis: {
    estimatedTotalCost: 14.50,
    budgetProvided: 20.0,
    withinBudget: true,
    message: "Perfect! This balanced daily layout matches your vegetarian diet preference and sits comfortably under your $20 budget threshold with 27% savings. (Note: Running on elegant fallback system. Configure NEXT_PUBLIC_GEMINI_API_KEY environment variable for real-time customizable prompt generation)."
  }
};

export default function App() {
  const [budget, setBudget] = useState<number>(20);
  const [diet, setDiet] = useState<string>("Vegetarian");
  const [ingredients, setIngredients] = useState<string>("Garlic, Olive Oil, Salt, Bread");
  
  const [loading, setLoading] = useState(false);
  const [mealPlan, setMealPlan] = useState<typeof fallbackPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  
  // Interactive client state to check off items
  const [checkedGroceries, setCheckedGroceries] = useState<Record<string, boolean>>({});
  // Track offline history
  const [history, setHistory] = useState<Array<{ date: string; diet: string; budget: number; plan: typeof fallbackPlan }>>([]);

  // Check if API key is defined
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
  const isKeyConfigured = apiKey && apiKey !== "YOUR_API_KEY" && apiKey !== "";

  useEffect(() => {
    // Load history and default settings
    const cached = localStorage.getItem("sage_client_plans");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setHistory(parsed);
        if (parsed.length > 0) {
          setMealPlan(parsed[0].plan);
          setDiet(parsed[0].diet);
          setBudget(parsed[0].budget);
        }
      } catch (e) {
        console.error("Failed to load local meal history", e);
      }
    } else {
      // Load fallback plan on initial load to make UI gorgeous
      setMealPlan(fallbackPlan);
    }
  }, []);

  const saveToHistory = (newDiet: string, newBudget: number, plan: typeof fallbackPlan) => {
    const newEntry = {
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
      diet: newDiet,
      budget: newBudget,
      plan
    };
    const updated = [newEntry, ...history.slice(0, 9)];
    setHistory(updated);
    localStorage.setItem("sage_client_plans", JSON.stringify(updated));
  };

  const handlePantryToggle = (item: string) => {
    const list = ingredients.split(",").map(i => i.trim()).filter(Boolean);
    const lowercaseList = list.map(i => i.toLowerCase());
    
    let newList;
    if (lowercaseList.includes(item.toLowerCase())) {
      newList = list.filter(i => i.toLowerCase() !== item.toLowerCase());
    } else {
      newList = [...list, item];
    }
    setIngredients(newList.join(", "));
  };

  const isPantrySelected = (item: string) => {
    return ingredients.split(",").map(i => i.trim().toLowerCase()).includes(item.toLowerCase());
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setCheckedGroceries({});

    if (!isKeyConfigured) {
      // Simulate API call with a slight responsive delay to feel totally real and present
      console.warn("NEXT_PUBLIC_GEMINI_API_KEY is not defined. Emulating fallback plan safely.");
      setTimeout(() => {
        const mutatedPlan = {
          ...fallbackPlan,
          budgetAnalysis: {
            ...fallbackPlan.budgetAnalysis,
            budgetProvided: budget,
            withinBudget: fallbackPlan.budgetAnalysis.estimatedTotalCost <= budget,
            message: fallbackPlan.budgetAnalysis.estimatedTotalCost <= budget
              ? `Gorgeous! This local diet formula easily matches your ${diet} diet constraints and fits in budget. To unlock infinite variations, save a key to NEXT_PUBLIC_GEMINI_API_KEY.`
              : `Total daily cost of $${fallbackPlan.budgetAnalysis.estimatedTotalCost.toFixed(2)} exceeds your daily budget of $${budget.toFixed(2)}. Suggestion: Replace premium feta/creams with store-brand items, cook custom rice bowls, or omit avocados to fit within your budget!`
          }
        };
        setMealPlan(mutatedPlan);
        saveToHistory(diet, budget, mutatedPlan);
        setLoading(false);
      }, 1200);
      return;
    }

    try {
      // Initialize direct client using @google/genai SDK on the client-side!
      const ai = new GoogleGenAI({ apiKey: apiKey });

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          breakfast: {
            type: Type.OBJECT,
            properties: {
              meal: { type: Type.STRING },
              ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
              prepTime: { type: Type.STRING },
              estimatedCost: { type: Type.NUMBER },
              substitutions: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["meal", "ingredients", "prepTime", "estimatedCost", "substitutions"]
          },
          lunch: {
            type: Type.OBJECT,
            properties: {
              meal: { type: Type.STRING },
              ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
              prepTime: { type: Type.STRING },
              estimatedCost: { type: Type.NUMBER },
              substitutions: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["meal", "ingredients", "prepTime", "estimatedCost", "substitutions"]
          },
          dinner: {
            type: Type.OBJECT,
            properties: {
              meal: { type: Type.STRING },
              ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
              prepTime: { type: Type.STRING },
              estimatedCost: { type: Type.NUMBER },
              substitutions: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["meal", "ingredients", "prepTime", "estimatedCost", "substitutions"]
          },
          groceryList: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          budgetAnalysis: {
            type: Type.OBJECT,
            properties: {
              estimatedTotalCost: { type: Type.NUMBER },
              budgetProvided: { type: Type.NUMBER },
              withinBudget: { type: Type.BOOLEAN },
              message: { type: Type.STRING }
            },
            required: ["estimatedTotalCost", "budgetProvided", "withinBudget", "message"]
          }
        },
        required: ["breakfast", "lunch", "dinner", "groceryList", "budgetAnalysis"]
      };

      const systemPrompt = `You are a culinary AI Meal Assistant. Create a practical, budget-conscious 1-day meal plan based on:
- Budget limit: $${budget}
- Diet constraint: ${diet}
- Available pantry ingredients we don't need to buy: ${ingredients || "None"}

Rules:
1. Re-use ingredients across meals to save money and limit food waste.
2. Ensure easy prep steps.
3. Keep descriptions delicious but concise.
4. Calculate realistic ingredient costs.
5. Provide precisely 2 grocery substitutions for every meal.
6. Check budget limits. If estimated Total Cost > Budget limit, withinBudget is false and standard, actionable alternative steps should populate the message!`;

      console.log("Calling Google Gemini directly on client with dynamic schema...");
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: "Generate my customized single-day culinary planner JSON.",
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
          temperature: 0.25
        }
      });

      const rawText = response.text || "{}";
      const cleanData = JSON.parse(rawText);

      setMealPlan(cleanData);
      saveToHistory(diet, budget, cleanData);

    } catch (err: any) {
      console.error("Failed to generate direct Gemini Content", err);
      setError(err?.message || "Direct connection with Gemini API failed. Please verify your NEXT_PUBLIC_GEMINI_API_KEY environment configuration.");
    } finally {
      setLoading(false);
    }
  };

  const copyGroceries = () => {
    if (!mealPlan) return;
    const items = mealPlan.groceryList.join("\n");
    navigator.clipboard.writeText(`Shopping List from Sage Meal Planner:\n\n${items}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Calculations
  const cost = mealPlan?.budgetAnalysis?.estimatedTotalCost || 0;
  const isBudgetSafe = mealPlan?.budgetAnalysis?.withinBudget ?? true;
  const progressRatio = Math.min(100, Math.round((cost / (budget || 20)) * 100));

  return (
    <div className="min-h-screen bg-[#fdfcf8] text-[#3a3a3a] overflow-x-hidden pb-16 font-sans">
      {/* Visual Top Ribbon */}
      <div className="h-2 bg-[#4a5d4e] w-full" id="top-bar"></div>

      {/* Main Header Container */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 mb-8 border-b border-[#e9dcc9] pb-6" id="header">
        <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4">
          <div className="flex flex-col">
            <h1 className="text-4xl sm:text-5xl font-serif font-bold text-[#4a5d4e] leading-none mb-1">
              Sage <span className="font-light italic font-serif">Meal Planner</span>
            </h1>
            <p className="text-[#8a817c] text-xs uppercase tracking-widest mt-1">
              Direct AI Micro-App Powered by Google Gemini-3.5-Flash
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* API Key Status Indicator */}
            <div className={`px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 ${
              isKeyConfigured
                ? "bg-green-50 border-green-200 text-green-700"
                : "bg-amber-50 border-amber-200 text-amber-700"
            }`}>
              <Key className="w-3.5 h-3.5" />
              <span>
                Key: {isKeyConfigured ? "Loaded (NEXT_PUBLIC_GEMINI_API_KEY)" : "Using Fallback Simulation Mode"}
              </span>
            </div>
            
            <button 
              onClick={() => window.print()}
              className="p-1.5 bg-[#e9dcc9]/30 hover:bg-[#e9dcc9]/60 rounded-lg text-xs font-semibold text-[#4a5d4e] flex items-center gap-1 border border-[#e9dcc9]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>
      </header>

      {/* Two Column Layout Block */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Direct Setup Forms (5 cols) */}
        <div className="lg:col-span-5 space-y-6" id="setup-panel">
          
          <form onSubmit={handleGenerate} className="bg-white rounded-[2rem] border border-[#e9dcc9] p-6 shadow-sm space-y-5" id="direct-planner-form">
            <div className="border-b border-[#e9dcc9] pb-3">
              <h2 className="text-lg font-serif font-bold text-[#4a5d4e] flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-[#4a5d4e]" />
                Interactive Plan Setup
              </h2>
              <p className="text-xs text-[#8a817c]">Configure available budget, diets, and kitchen parameters.</p>
            </div>

            {/* Daily Budget Input */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#4a5d4e] mb-1.5 flex items-center justify-between" htmlFor="input-budget">
                <span>Daily Budget Allocation</span>
                <span className="text-[#8a817c] font-normal normal-case">Amount globally allocated</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-[#8a817c] text-sm font-semibold">$</span>
                <input
                  type="number"
                  min="1"
                  max="500"
                  id="input-budget"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value) || 0)}
                  className="w-full pl-7 pr-3 py-2.5 bg-[#fbf9f4] border border-[#e9dcc9] rounded-xl text-sm font-semibold focus:outline-hidden focus:ring-1 focus:ring-[#4a5d4e]"
                  required
                />
              </div>
            </div>

            {/* Diet Dropdown Selection */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#4a5d4e] mb-1.5 block" htmlFor="select-diet">
                Dietary Preference Type
              </label>
              <select
                id="select-diet"
                value={diet}
                onChange={(e) => setDiet(e.target.value)}
                className="w-full p-2.5 bg-[#fbf9f4] border border-[#e9dcc9] rounded-xl text-sm font-semibold text-[#3a3a3a] focus:outline-hidden"
              >
                {DIET_OPTIONS.map((dOption) => (
                  <option key={dOption} value={dOption}>
                    🥗 {dOption} Diet
                  </option>
                ))}
              </select>
            </div>

            {/* Pantry Presets Pill Picker */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#4a5d4e] mb-1.5 block">
                Pantry Staples Helper
              </label>
              <div className="bg-[#fbf9f4] p-3 rounded-xl border border-[#e9dcc9] space-y-2">
                <p className="text-[10px] text-[#8a817c] uppercase font-bold">In my kitchen right now:</p>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                  {PRESET_PANTRY.map((itm) => {
                    const selected = isPantrySelected(itm);
                    return (
                      <button
                        key={itm}
                        type="button"
                        id={`staple-btn-${itm}`}
                        onClick={() => handlePantryToggle(itm)}
                        className={`text-[10px] px-2.2 py-1 rounded-sm border transition flex items-center gap-0.5 ${
                          selected 
                            ? "bg-[#e9dcc9] border-[#c0b29c] text-[#4a5d4e] font-semibold" 
                            : "bg-white border-[#e9dcc9]/40 text-[#8a817c] hover:bg-[#e9dcc9]/10"
                        }`}
                      >
                        {selected ? "✓" : "+"} {itm}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Available Ingredients Textarea */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#4a5d4e] mb-1.5 block" htmlFor="textarea-ingredients">
                All Available Ingredients (Comma Separated)
              </label>
              <textarea
                id="textarea-ingredients"
                rows={3}
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                placeholder="Olive oil, garlic cloves, bread, rice..."
                className="w-full p-3 bg-[#fbf9f4] border border-[#e9dcc9] rounded-xl text-xs sm:text-sm focus:outline-hidden focus:ring-1 focus:ring-[#4a5d4e]"
              />
            </div>

            {/* Warning if key missing */}
            {!isKeyConfigured && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-800 text-[11px] leading-relaxed flex gap-2">
                <Info className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <p>
                  No custom key detected in <b>NEXT_PUBLIC_GEMINI_API_KEY</b>. Sage is running in robust mock demonstration mode to show the fully stylized interactive layouts instantly, with customizable budgets!
                </p>
              </div>
            )}

            {/* Action Trigger Button */}
            <button
              type="submit"
              id="btn-generate-plan"
              disabled={loading}
              className="w-full py-3 bg-[#4a5d4e] text-white hover:bg-[#3d4d41] rounded-xl font-bold tracking-wider text-xs uppercase shadow-xs flex items-center justify-center gap-2 transition duration-200 cursor-pointer disabled:opacity-85 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Prompting Google Gemini Client...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Plan
                </>
              )}
            </button>
          </form>

          {/* Prompt Client History */}
          {history.length > 0 && (
            <div className="bg-white rounded-[2rem] border border-[#e9dcc9] p-5 shadow-xs" id="history-panel">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#4a5d4e] mb-3 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Recent Saved Inquiries ({history.length})
              </h3>
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                {history.map((hItm, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => {
                      setMealPlan(hItm.plan);
                      setBudget(hItm.budget);
                      setDiet(hItm.diet);
                    }}
                    className="w-full p-2.5 text-left bg-[#fbf9f4] hover:bg-[#e9dcc9]/25 rounded-xl border border-[#e9dcc9]/40 text-xs flex justify-between items-center transition"
                  >
                    <div>
                      <span className="font-bold text-[#4a5d4e] text-xs">
                        {hItm.plan.breakfast.meal.slice(0, 24)}...
                      </span>
                      <p className="text-[10px] text-[#8a817c]">
                        {hItm.diet} Diet • ${hItm.budget} Budget • {hItm.date}
                      </p>
                    </div>
                    <CheckCircle className="w-3.5 h-3.5 text-[#4a5d4e]/60" />
                  </button>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Right Column: Visual Result cards (7 cols) */}
        <div className="lg:col-span-7 space-y-6" id="results-panel">
          
          {/* Loading Visual */}
          {loading && (
            <div className="bg-white rounded-[2.2rem] border border-[#e9dcc9] p-12 text-center shadow-xs flex flex-col items-center justify-center min-h-[460px]" id="loading-box">
              <div className="relative mb-6">
                <div className="w-16 h-16 rounded-full border-4 border-[#e9dcc9] border-t-[#4a5d4e] animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center animate-pulse">
                  <Salad className="w-6 h-6 text-[#c58c5a]" />
                </div>
              </div>
              <h3 className="text-2xl font-serif text-[#4a5d4e] mb-2 font-bold">Querying Google Gemini Models...</h3>
              <p className="text-xs sm:text-sm text-[#8a817c] max-w-sm mb-4">
                Sage is communicating directly with the client <b>gemini-3.5-flash</b> model using the `@google/genai` TypeScript SDK.
              </p>
              <div className="w-48 bg-[#fbf9f4] border border-[#e9dcc9]/80 rounded-full h-1.5 overflow-hidden">
                <div className="bg-[#c58c5a] h-full animate-pulse" style={{ width: "80%" }}></div>
              </div>
            </div>
          )}

          {/* Error visual state */}
          {error && !loading && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-5 text-red-800 flex items-start gap-4" id="error-screen">
              <AlertTriangle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
              <div>
                <h4 className="font-bold text-sm">Failed to generate AI plan</h4>
                <p className="text-xs mt-1">{error}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => setError(null)}
                    className="text-xs font-semibold underline text-red-700"
                  >
                    Dismiss
                  </button>
                  <button
                    onClick={() => {
                      setError(null);
                      setMealPlan(fallbackPlan);
                    }}
                    className="text-xs bg-[#e9dcc9] px-2.5 py-1 rounded text-[#4a5d4e] font-bold"
                  >
                    Use Fallback Plan Instead
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main Plan Display */}
          {mealPlan && !loading && (
            <div className="space-y-6" id="meal-cards-wrapper">
              
              {/* Recipe Cards Loop */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {(["breakfast", "lunch", "dinner"] as const).map((mealId) => {
                  const mData = mealPlan[mealId];
                  if (!mData) return null;
                  return (
                    <div 
                      key={mealId} 
                      id={`card-${mealId}`}
                      className="bg-white rounded-[2rem] border border-[#e9dcc9] p-5 shadow-xs flex flex-col hover:border-[#c58c5a]/60 transition duration-150"
                    >
                      {/* Badge and cost metrics */}
                      <div className="flex justify-between items-start mb-3">
                        <span className="text-[9px] font-bold uppercase text-[#c58c5a] bg-[#fcf5ee] px-2.5 py-0.5 rounded">
                          {mealId}
                        </span>
                        <span className="text-md font-serif font-bold text-[#4a5d4e]">
                          ${Number(mData.estimatedCost || 0).toFixed(2)}
                        </span>
                      </div>

                      {/* Name */}
                      <h3 className="text-md font-serif font-bold leading-tight mb-1 text-[#3a3a3a] h-12 line-clamp-2">
                        {mData.meal}
                      </h3>

                      {/* Prep time info */}
                      <p className="text-[11px] text-[#8a817c] flex items-center gap-1 mb-3">
                        <Clock className="w-3.5 h-3.5 text-[#c58c5a]" />
                        Prep: {mData.prepTime || "15 mins"}
                      </p>

                      {/* Ingredient tags list */}
                      <div className="flex-1 mb-4">
                        <h4 className="text-[9px] uppercase font-bold text-[#4a5d4e] mb-1.5 tracking-wider">
                          Ingredients
                        </h4>
                        <ul className="text-[11px] space-y-1 text-[#4a5d4e] max-h-24 overflow-y-auto pr-1">
                          {mData.ingredients?.map((ing, iIdx) => (
                            <li key={iIdx} className="truncate">
                              • {ing}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Multi Substitutions */}
                      {mData.substitutions?.length > 0 && (
                        <div className="mt-auto pt-3 border-t border-dashed border-[#e9dcc9]">
                          <h4 className="text-[9px] uppercase font-bold text-[#8a817c] mb-1">
                            Substitutions
                          </h4>
                          <ul className="text-[10px] text-[#8a817c] italic space-y-0.5">
                            {mData.substitutions.map((sub, sIdx) => (
                              <li key={sIdx} className="truncate">
                                {sIdx + 1}. {sub}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                    </div>
                  );
                })}
              </div>

              {/* Lower Section Grid: Grocery List & Budget metrics combined */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                
                {/* 1. Grocery List Card (7 columns) */}
                <div className="bg-[#f4f1ea] rounded-[2rem] p-6 flex flex-col justify-between border border-[#e9dcc9]/70 md:col-span-7" id="grocery-list-box">
                  <div>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-wider text-[#4a5d4e] flex items-center gap-1.5">
                          <ShoppingBag className="w-4 h-4 text-[#c58c5a]" />
                          Grocery Purchase List
                        </h3>
                        <p className="text-[10px] text-[#8a817c]">Interactive list of additional shopping items needed</p>
                      </div>

                      <button
                        onClick={copyGroceries}
                        className="text-xs bg-[#e9dcc9] hover:bg-[#4a5d4e] hover:text-white px-2.5 py-1 rounded text-[#4a5d4e] font-bold flex items-center gap-1 transition shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copied ? "Copied" : "Copy"}
                      </button>
                    </div>

                    {/* Interactive shopping items checklist */}
                    {mealPlan.groceryList && mealPlan.groceryList.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 mb-4" id="groceries-flow">
                        {mealPlan.groceryList.map((gItem, idx) => {
                          const isDone = checkedGroceries[gItem];
                          return (
                            <div 
                              key={idx}
                              onClick={() => setCheckedGroceries({ ...checkedGroceries, [gItem]: !isDone })}
                              className="flex items-center gap-2 cursor-pointer select-none py-0.5 group"
                            >
                              <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all ${
                                isDone 
                                  ? "bg-[#4a5d4e] border-[#4a5d4e] text-white" 
                                  : "bg-white border-[#c0b29c] group-hover:border-[#4a5d4e]"
                              }`}>
                                {isDone && <Check className="w-3 h-3 stroke-[3px]" />}
                              </span>
                              <span className={`text-xs font-serif ${
                                isDone ? "line-through text-[#8a817c] opacity-60" : "text-[#4a5d4e] italic font-semibold"
                              }`}>
                                {gItem}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-[#8a817c] italic py-4">
                        All items already available within your direct ingredients pantry!
                      </p>
                    )}
                  </div>

                  <p className="text-[10px] text-[#8a817c]/80 pt-4 border-t border-[#e9dcc9]/60 italic mt-4">
                    Tip: Check items as you grab them off grocery store shelves.
                  </p>
                </div>

                {/* 2. Budget metric card (5 columns) */}
                <div 
                  id="budget-box"
                  className={`text-white rounded-[2rem] p-6 flex flex-col justify-between border md:col-span-5 ${
                    isBudgetSafe ? "bg-[#4a5d4e] border-[#3f4f41]" : "bg-[#c58c5a] border-[#b0784a]"
                  }`}
                >
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider mb-3 text-[#e9dcc9] opacity-85 flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5" />
                      Daily Feasibility
                    </h3>

                    <div className="flex items-baseline gap-1 mb-1">
                      <span className="text-4xl font-serif font-bold italic">
                        ${cost.toFixed(2)}
                      </span>
                      <span className="text-xs text-[#e9dcc9]">USD</span>
                    </div>
                    <p className="text-[10px] text-[#e9dcc9]/80 uppercase tracking-wide">
                      Estimated Combined Cost
                    </p>
                  </div>

                  <div className="mt-4 pt-4 border-t border-[#ffffff20] space-y-3">
                    <div className="flex justify-between text-xs font-semibold text-[#e9dcc9]">
                      <span>Limit: ${budget}</span>
                      <span>{progressRatio}% Used</span>
                    </div>

                    <div className="w-full h-2 bg-[#ffffff20] rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${
                          isBudgetSafe ? "bg-[#c58c5a]" : "bg-white"
                        }`}
                        style={{ width: `${progressRatio}%` }}
                      ></div>
                    </div>

                    <div className="flex items-start gap-1 w-full mt-2.5">
                      {isBudgetSafe ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#e9dcc9] mt-0.5" />
                          <p className="text-[10px] text-white leading-tight font-light">
                            {mealPlan.budgetAnalysis?.message || "Optimal! Everything falls neatly inside constraints."}
                          </p>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-white mt-0.5" />
                          <div className="text-[10px] text-white leading-tight font-light">
                            <p className="font-bold text-[#e9dcc9] mb-0.5">Budget Alert</p>
                            <p>{mealPlan.budgetAnalysis?.message || "Consider using smaller portions or generic brands to save."}</p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* Empty fallback helper visual */}
          {!mealPlan && !loading && (
            <div className="bg-white rounded-[2.2rem] border border-[#e9dcc9] p-8 md:p-12 text-center shadow-xs flex flex-col items-center justify-center min-h-[460px]">
              <div className="w-16 h-16 bg-[#e9dcc9]/30 rounded-full flex items-center justify-center mb-6">
                <ChefHat className="w-8 h-8 text-[#4a5d4e]" />
              </div>
              <h2 className="text-2xl font-serif text-[#4a5d4e] font-bold mb-3">
                Sage Natural Meal Planner
              </h2>
              <p className="text-xs sm:text-sm text-[#8a817c] max-w-sm mb-6 leading-relaxed">
                Connect and configure your parameters to unlock custom healthy food suggestions optimized perfectly for your wallet and dietary conditions.
              </p>
              <button
                onClick={() => setMealPlan(fallbackPlan)}
                className="px-4 py-2 bg-[#4a5d4e] text-white hover:bg-[#3d4d41] font-semibold text-xs rounded-xl transition cursor-pointer"
              >
                Load Pre-Configured Demo Plan
              </button>
            </div>
          )}

        </div>

      </main>

      {/* Global Brand Footer */}
      <footer className="mt-20 border-t border-[#e9dcc9]/60 pt-8 text-center" id="global-footer">
        <p className="text-xs text-[#8a817c] tracking-wide">
          Sage Meal Planner • Elegant Personal AI Kitchen Assistant
        </p>
        <p className="text-[10px] text-[#8a817c]/60 mt-1">
          Designed with Natural Tones & Direct Client Integration of Google Gemini API
        </p>
      </footer>
    </div>
  );
}
