const COOKING_CONVERSION = {
    '白米饭': { rawToCooked: 2.3, cookedCaloriesPer100g: 130, rawCaloriesPer100g: 365 },
    '糙米饭': { rawToCooked: 2.2, cookedCaloriesPer100g: 112, rawCaloriesPer100g: 353 },
    '面条': { rawToCooked: 2.5, cookedCaloriesPer100g: 110, rawCaloriesPer100g: 371 },
    '鸡胸肉': { rawToCooked: 0.7, cookedCaloriesPer100g: 165, rawCaloriesPer100g: 120 },
    '牛肉': { rawToCooked: 0.65, cookedCaloriesPer100g: 250, rawCaloriesPer100g: 187 },
    '猪肉': { rawToCooked: 0.6, cookedCaloriesPer100g: 395, rawCaloriesPer100g: 242 },
    '鱼肉': { rawToCooked: 0.75, cookedCaloriesPer100g: 113, rawCaloriesPer100g: 96 },
    '虾仁': { rawToCooked: 0.7, cookedCaloriesPer100g: 99, rawCaloriesPer100g: 71 },
    '鸡蛋': { rawToCooked: 0.9, cookedCaloriesPer100g: 144, rawCaloriesPer100g: 143 },
    '土豆': { rawToCooked: 1.2, cookedCaloriesPer100g: 77, rawCaloriesPer100g: 77 },
    '西兰花': { rawToCooked: 0.95, cookedCaloriesPer100g: 34, rawCaloriesPer100g: 34 },
    '胡萝卜': { rawToCooked: 0.95, cookedCaloriesPer100g: 41, rawCaloriesPer100g: 41 },
    '清炒白菜': { rawToCooked: 0.3, cookedCaloriesPer100g: 40, rawCaloriesPer100g: 12 },
};

const CATEGORY_HUE_RANGES = {
    '蔬菜': { min: 75, max: 160 },
    '主食': { min: 35, max: 75 },
    '肉类': { min: 0, max: 35 },
    '水果': { min: 0, max: 60 },
};

function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let hue = 0;
    let saturation = 0;
    const lightness = (max + min) / 2;
    
    if (max !== min) {
        const delta = max - min;
        saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
        
        if (max === r) {
            hue = ((g - b) / delta) % 6;
        } else if (max === g) {
            hue = (b - r) / delta + 2;
        } else {
            hue = (r - g) / delta + 4;
        }
        hue *= 60;
        if (hue < 0) hue += 360;
    }
    
    return {
        hue: hue,
        saturation: saturation * 100,
        lightness: lightness * 100
    };
}

function createImageDataMock(r, g, b, width = 10, height = 10) {
    const size = width * height;
    const data = new Uint8ClampedArray(size * 4);
    for (let i = 0; i < size; i++) {
        data[i * 4] = r;
        data[i * 4 + 1] = g;
        data[i * 4 + 2] = b;
        data[i * 4 + 3] = 255;
    }
    return { data, width, height };
}

function analyzeColorWithCorrection(imageData) {
    const data = imageData.data;
    let totalR = 0, totalG = 0, totalB = 0, count = 0;
    let maxR = 0, maxG = 0, maxB = 0;
    let minR = 255, minG = 255, minB = 255;
    
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];
        
        if (a > 50) {
            totalR += r;
            totalG += g;
            totalB += b;
            count++;
            
            if (r > maxR) maxR = r;
            if (g > maxG) maxG = g;
            if (b > maxB) maxB = b;
            if (r < minR) minR = r;
            if (g < minG) minG = g;
            if (b < minB) minB = b;
        }
    }
    
    if (count === 0) {
        return { r: 128, g: 128, b: 128, hue: 0, saturation: 0, brightness: 50, isLowLight: false };
    }
    
    let avgR = totalR / count;
    let avgG = totalG / count;
    let avgB = totalB / count;
    
    const brightness = (avgR + avgG + avgB) / 3;
    const dynamicRange = (maxR - minR + maxG - minG + maxB - minB) / 3;
    
    const isPureColor = dynamicRange < 5;
    let isLowLight = false;
    
    if (isPureColor) {
        isLowLight = brightness < 60;
    } else {
        isLowLight = brightness < 80 || dynamicRange < 30;
    }
    
    if (isLowLight) {
        const targetBrightness = 140;
        const correctionFactor = brightness > 0 ? targetBrightness / brightness : 2;
        avgR = Math.min(255, avgR * correctionFactor);
        avgG = Math.min(255, avgG * correctionFactor);
        avgB = Math.min(255, avgB * correctionFactor);
        
        const maxColor = Math.max(avgR, avgG, avgB);
        const minColor = Math.min(avgR, avgG, avgB);
        const saturationBoost = maxColor > minColor ? 1.3 : 1;
        
        avgR = Math.min(255, avgR + (avgR - (avgR + avgG + avgB) / 3) * (saturationBoost - 1));
        avgG = Math.min(255, avgG + (avgG - (avgR + avgG + avgB) / 3) * (saturationBoost - 1));
        avgB = Math.min(255, avgB + (avgB - (avgR + avgG + avgB) / 3) * (saturationBoost - 1));
        
        avgR = Math.max(0, Math.min(255, avgR));
        avgG = Math.max(0, Math.min(255, avgG));
        avgB = Math.max(0, Math.min(255, avgB));
    }
    
    const hsl = rgbToHsl(avgR, avgG, avgB);
    
    return {
        r: Math.round(avgR),
        g: Math.round(avgG),
        b: Math.round(avgB),
        hue: hsl.hue,
        saturation: hsl.saturation,
        brightness: hsl.lightness,
        isLowLight: isLowLight,
        rawBrightness: (totalR + totalG + totalB) / 3 / count,
        dynamicRange: dynamicRange,
        originalBrightness: brightness
    };
}

function matchFoodByColor(color, allFoods) {
    const hue = color.hue;
    const saturation = color.saturation;
    const brightness = color.brightness;
    
    let bestMatch = null;
    let bestScore = Infinity;
    
    let detectedCategory = null;
    
    const isRedHue = hue >= 350 || hue <= 50;
    const isGreenHue = hue >= 75 && hue <= 160;
    const isYellowHue = hue >= 35 && hue <= 75;
    
    if (isGreenHue && saturation > 15) {
        detectedCategory = '蔬菜';
    } else if (isYellowHue && brightness > 50) {
        detectedCategory = '主食';
    } else if (isRedHue) {
        if (saturation > 40) {
            detectedCategory = '肉类';
        } else if (brightness > 60) {
            detectedCategory = '主食';
        } else {
            detectedCategory = '肉类';
        }
    }
    
    allFoods.forEach(food => {
        if (detectedCategory && food.category !== detectedCategory) {
            if (!(detectedCategory === '水果' && food.category === '蔬菜')) {
                return;
            }
        }
        
        if (food.color_hue_range) {
            const [min, max] = food.color_hue_range.split('-').map(Number);
            let inRange = false;
            
            if (min <= max) {
                inRange = hue >= min && hue <= max;
            } else {
                inRange = hue >= min || hue <= max;
            }
            
            if (isRedHue && (min <= 50 || max >= 350)) {
                inRange = true;
            }
            
            if (inRange) {
                let hueDiff;
                if (isRedHue) {
                    const diff1 = Math.abs(hue - 0);
                    const diff2 = Math.abs(hue - 360);
                    hueDiff = Math.min(diff1, diff2);
                } else {
                    const center = (min + max) / 2;
                    hueDiff = Math.abs(hue - center);
                }
                
                let score = hueDiff;
                
                if (food.category === detectedCategory) {
                    score *= 0.3;
                }
                
                if (score < bestScore) {
                    bestScore = score;
                    bestMatch = food;
                }
            }
        }
    });
    
    if (!bestMatch) {
        if (detectedCategory === '蔬菜') {
            if (hue >= 90 && hue <= 140) {
                bestMatch = allFoods.find(f => f.name === '清炒白菜') || allFoods[0];
            } else {
                bestMatch = allFoods.find(f => f.name === '西兰花') || allFoods[0];
            }
        } else if (detectedCategory === '主食') {
            bestMatch = allFoods.find(f => f.name === '白米饭') || allFoods[0];
        } else if (detectedCategory === '肉类') {
            if (brightness > 55) {
                bestMatch = allFoods.find(f => f.name === '鸡胸肉') || allFoods[0];
            } else {
                bestMatch = allFoods.find(f => f.name === '牛肉') || allFoods[0];
            }
        } else {
            bestMatch = allFoods[0];
        }
    }
    
    return bestMatch;
}

function mergeFoodAreas(areas) {
    const merged = {};
    
    areas.forEach(area => {
        const key = area.food.id;
        if (merged[key]) {
            merged[key].volume += area.volume;
            if (area.areaPixels > merged[key].areaPixels) {
                merged[key].selection = area.selection;
                merged[key].areaPixels = area.areaPixels;
            }
        } else {
            merged[key] = { ...area };
        }
    });
    
    return Object.values(merged);
}

function calculateCookingConversion(foodName, cookedWeight) {
    const conversion = COOKING_CONVERSION[foodName];
    if (!conversion) {
        return {
            hasConversion: false,
            rawEquivalent: cookedWeight,
            cookedWeight: cookedWeight,
            rawToCooked: 1,
            cookedCalories: 0,
            rawCalories: 0
        };
    }
    
    const rawEquivalent = Math.round(cookedWeight / conversion.rawToCooked);
    const cookedCalories = Math.round((conversion.cookedCaloriesPer100g * cookedWeight) / 100);
    const rawCalories = Math.round((conversion.rawCaloriesPer100g * rawEquivalent) / 100);
    
    return {
        hasConversion: true,
        rawEquivalent: rawEquivalent,
        cookedWeight: cookedWeight,
        rawToCooked: conversion.rawToCooked,
        cookedCalories: cookedCalories,
        rawCalories: rawCalories,
        cookedCaloriesPer100g: conversion.cookedCaloriesPer100g,
        rawCaloriesPer100g: conversion.rawCaloriesPer100g
    };
}

function calculateNutrition(food, volume) {
    const calories = Math.round((food.calories * volume) / 100);
    const protein = ((food.protein * volume) / 100).toFixed(1);
    const carbs = ((food.carbs * volume) / 100).toFixed(1);
    const fat = ((food.fat * volume) / 100).toFixed(1);
    
    const conversion = calculateCookingConversion(food.name, volume);
    
    return {
        name: food.name,
        category: food.category,
        volume: volume,
        calories: calories,
        protein: parseFloat(protein),
        carbs: parseFloat(carbs),
        fat: parseFloat(fat),
        cookingConversion: conversion
    };
}

function calculateTotalNutrition(foods) {
    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;
    const details = [];
    
    foods.forEach(item => {
        const result = calculateNutrition(item.food || item, item.volume);
        totalCalories += result.calories;
        totalProtein += result.protein;
        totalCarbs += result.carbs;
        totalFat += result.fat;
        details.push(result);
    });
    
    return {
        total: {
            calories: Math.round(totalCalories),
            protein: totalProtein.toFixed(1),
            carbs: totalCarbs.toFixed(1),
            fat: totalFat.toFixed(1)
        },
        details: details
    };
}

function detectMemoryLeak(before, after, threshold = 1.5) {
    const growth = after / before;
    const isLeaking = growth > threshold;
    
    return {
        before: before,
        after: after,
        growth: growth,
        isLeaking: isLeaking,
        threshold: threshold,
        message: isLeaking 
            ? `检测到潜在内存泄漏：内存增长 ${(growth * 100 - 100).toFixed(0)}%，超过阈值 ${(threshold - 1) * 100}%`
            : `内存正常：增长 ${(growth * 100 - 100).toFixed(0)}%，低于阈值 ${(threshold - 1) * 100}%`
    };
}

module.exports = {
    COOKING_CONVERSION,
    CATEGORY_HUE_RANGES,
    rgbToHsl,
    createImageDataMock,
    analyzeColorWithCorrection,
    matchFoodByColor,
    mergeFoodAreas,
    calculateCookingConversion,
    calculateNutrition,
    calculateTotalNutrition,
    detectMemoryLeak
};
