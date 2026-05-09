const TEST_FOODS = [
    { id: 1, name: '白米饭', category: '主食', calories: 130, protein: 2.6, carbs: 28.0, fat: 0.3, color_hue_range: '40-60', density: 0.8 },
    { id: 2, name: '糙米饭', category: '主食', calories: 112, protein: 3.0, carbs: 23.0, fat: 0.9, color_hue_range: '35-50', density: 0.8 },
    { id: 3, name: '馒头', category: '主食', calories: 223, protein: 7.0, carbs: 45.0, fat: 1.1, color_hue_range: '40-60', density: 0.6 },
    { id: 4, name: '面条', category: '主食', calories: 110, protein: 3.5, carbs: 22.0, fat: 0.5, color_hue_range: '45-65', density: 0.7 },
    { id: 5, name: '鸡胸肉', category: '肉类', calories: 165, protein: 31.0, carbs: 0.0, fat: 3.6, color_hue_range: '15-40', density: 1.0 },
    { id: 6, name: '牛肉', category: '肉类', calories: 250, protein: 26.0, carbs: 0.0, fat: 15.0, color_hue_range: '0-25', density: 1.0 },
    { id: 7, name: '猪肉', category: '肉类', calories: 395, protein: 13.2, carbs: 2.4, fat: 37.0, color_hue_range: '10-35', density: 1.0 },
    { id: 8, name: '番茄炒蛋', category: '蔬菜', calories: 85, protein: 4.0, carbs: 5.0, fat: 6.0, color_hue_range: '0-50', density: 0.9 },
    { id: 9, name: '清炒白菜', category: '蔬菜', calories: 40, protein: 1.5, carbs: 3.0, fat: 2.8, color_hue_range: '90-140', density: 0.7 },
    { id: 10, name: '西兰花', category: '蔬菜', calories: 34, protein: 2.8, carbs: 6.6, fat: 0.4, color_hue_range: '90-150', density: 0.8 },
    { id: 11, name: '胡萝卜', category: '蔬菜', calories: 41, protein: 0.9, carbs: 9.6, fat: 0.2, color_hue_range: '15-45', density: 0.9 },
    { id: 12, name: '黄瓜', category: '蔬菜', calories: 16, protein: 0.8, carbs: 3.6, fat: 0.1, color_hue_range: '80-130', density: 0.95 },
    { id: 13, name: '鸡蛋', category: '蛋类', calories: 144, protein: 13.0, carbs: 1.1, fat: 9.5, color_hue_range: '30-60', density: 1.0 },
    { id: 14, name: '豆腐', category: '豆制品', calories: 81, protein: 8.1, carbs: 3.8, fat: 3.7, color_hue_range: '70-100', density: 1.0 },
    { id: 15, name: '牛奶', category: '饮品', calories: 54, protein: 3.0, carbs: 5.0, fat: 3.2, color_hue_range: '40-70', density: 1.0 },
    { id: 16, name: '苹果', category: '水果', calories: 52, protein: 0.3, carbs: 14.0, fat: 0.2, color_hue_range: '0-30', density: 0.9 },
    { id: 17, name: '香蕉', category: '水果', calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, color_hue_range: '40-70', density: 0.95 },
    { id: 18, name: '橙子', category: '水果', calories: 47, protein: 0.9, carbs: 11.8, fat: 0.1, color_hue_range: '15-50', density: 0.9 },
];

const TEST_COLOR_SCENARIOS = {
    normalLight: {
        greenVegetable: { r: 80, g: 160, b: 80, hue: 120, saturation: 50, brightness: 47, expectedCategory: '蔬菜' },
        whiteRice: { r: 230, g: 220, b: 200, hue: 45, saturation: 15, brightness: 84, expectedCategory: '主食' },
        redMeat: { r: 180, g: 80, b: 80, hue: 0, saturation: 55, brightness: 51, expectedCategory: '肉类' },
        yellowBanana: { r: 255, g: 220, b: 80, hue: 50, saturation: 68, brightness: 65, expectedCategory: '水果' }
    },
    lowLight: {
        greenVegetable: { r: 25, g: 50, b: 25, hue: 120, saturation: 60, brightness: 14, expectedCategory: '蔬菜' },
        whiteRice: { r: 55, g: 50, b: 45, hue: 45, saturation: 10, brightness: 19, expectedCategory: '主食' },
        redMeat: { r: 65, g: 25, b: 25, hue: 0, saturation: 55, brightness: 17, expectedCategory: '肉类' }
    }
};

const COOKING_CONVERSION_TESTS = [
    { food: '白米饭', cookedWeight: 230, expectedRaw: 100, expectedCookedCalories: 299, expectedRawCalories: 365 },
    { food: '面条', cookedWeight: 250, expectedRaw: 100, expectedCookedCalories: 275, expectedRawCalories: 371 },
    { food: '鸡胸肉', cookedWeight: 70, expectedRaw: 100, expectedCookedCalories: 115, expectedRawCalories: 120 },
    { food: '牛肉', cookedWeight: 65, expectedRaw: 100, expectedCookedCalories: 162, expectedRawCalories: 187 },
    { food: '清炒白菜', cookedWeight: 30, expectedRaw: 100, expectedCookedCalories: 12, expectedRawCalories: 12 },
    { food: '未知食物', cookedWeight: 100, expectedRaw: 100, expectedCookedCalories: 0, expectedRawCalories: 0 }
];

module.exports = {
    TEST_FOODS,
    TEST_COLOR_SCENARIOS,
    COOKING_CONVERSION_TESTS
};
