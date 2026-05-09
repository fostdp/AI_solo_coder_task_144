const API_BASE = '';
let currentFoods = [];
let selectedFoodForSelect = null;
let canvas, ctx;
let isDrawing = false;
let startX, startY;
let selections = [];
let imageAnalyzedAreas = [];
let allFoods = [];
let allCategories = [];
let imgObj = null;
let fileReader = null;
let codeReader = null;
let currentBarcodeFood = null;
let allAllergens = [];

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

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

async function initializeApp() {
    canvas = document.getElementById('imageCanvas');
    ctx = canvas.getContext('2d');
    document.getElementById('datePicker').value = new Date().toISOString().split('T')[0];

    try {
        const [foodsRes, categoriesRes, allergensRes] = await Promise.all([
            fetch(`${API_BASE}/api/foods`),
            fetch(`${API_BASE}/api/foods/categories`),
            fetch(`${API_BASE}/api/allergens`)
        ]);
        allFoods = await foodsRes.json();
        allCategories = await categoriesRes.json();
        allAllergens = await allergensRes.json();
        
        renderFoodCategories();
        loadDashboard();
        renderAllergenList();
        loadWeightRecords();
        loadGoals();
    } catch (error) {
        console.error('初始化失败:', error);
    }

    setupCanvasEvents();
}

function setupCanvasEvents() {
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseleave', stopDrawing);
    canvas.addEventListener('touchstart', handleTouchStart);
    canvas.addEventListener('touchmove', handleTouchMove);
    canvas.addEventListener('touchend', stopDrawing);
}

function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
    };
}

function handleTouchStart(e) {
    e.preventDefault();
    const touch = e.touches[0];
    const coords = getCanvasCoords(touch);
    startDrawing({ clientX: touch.clientX, clientY: touch.clientY });
}

function handleTouchMove(e) {
    e.preventDefault();
    const touch = e.touches[0];
    draw({ clientX: touch.clientX, clientY: touch.clientY });
}

function startDrawing(e) {
    isDrawing = true;
    const coords = getCanvasCoords(e);
    startX = coords.x;
    startY = coords.y;
}

function draw(e) {
    if (!isDrawing) return;
    redrawCanvas();
    const coords = getCanvasCoords(e);
    const width = coords.x - startX;
    const height = coords.y - startY;
    
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(startX, startY, width, height);
    ctx.setLineDash([]);
}

function stopDrawing(e) {
    if (!isDrawing) return;
    isDrawing = false;
    const coords = getCanvasCoords(e);
    const endX = coords.x;
    const endY = coords.y;
    
    const selection = {
        id: Date.now() + Math.random(),
        x: Math.min(startX, endX),
        y: Math.min(startY, endY),
        width: Math.abs(endX - startX),
        height: Math.abs(endY - startY)
    };
    
    if (selection.width > 10 && selection.height > 10) {
        selections.push(selection);
        redrawCanvas();
    }
}

function redrawCanvas() {
    if (!imgObj) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imgObj, 0, 0, canvas.width, canvas.height);
    
    selections.forEach((sel, index) => {
        ctx.strokeStyle = ['#ff6b6b', '#feca57', '#48dbfb', '#1dd1a1', '#5f27cd'][index % 5];
        ctx.lineWidth = 3;
        ctx.strokeRect(sel.x, sel.y, sel.width, sel.height);
        
        ctx.fillStyle = ['#ff6b6b', '#feca57', '#48dbfb', '#1dd1a1', '#5f27cd'][index % 5];
        ctx.font = 'bold 14px Arial';
        ctx.fillText(`#${index + 1}`, sel.x + 5, sel.y + 20);
    });
    
    imageAnalyzedAreas.forEach((area, index) => {
        if (area.selection) {
            const sel = area.selection;
            ctx.strokeStyle = '#1dd1a1';
            ctx.lineWidth = 3;
            ctx.setLineDash([]);
            ctx.strokeRect(sel.x, sel.y, sel.width, sel.height);
            
            ctx.fillStyle = 'rgba(29, 209, 161, 0.9)';
            ctx.fillRect(sel.x, sel.y, 0, 24);
            
            const textWidth = ctx.measureText(area.food.name).width + 20;
            ctx.fillRect(sel.x, sel.y, textWidth, 24);
            
            ctx.fillStyle = 'white';
            ctx.font = 'bold 12px Arial';
            ctx.fillText(area.food.name, sel.x + 5, sel.y + 17);
        }
    });
}

function releaseImageResources() {
    if (imgObj) {
        imgObj.onload = null;
        imgObj.onerror = null;
        imgObj.src = '';
        imgObj = null;
    }
    if (fileReader) {
        fileReader.onload = null;
        fileReader.onerror = null;
        fileReader = null;
    }
    if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    if (window.gc) {
        try { window.gc(); } catch(e) {}
    }
}

function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    releaseImageResources();
    
    fileReader = new FileReader();
    fileReader.onload = function(e) {
        imgObj = new Image();
        imgObj.onload = function() {
            const maxWidth = 480;
            const maxHeight = 640;
            let width = imgObj.width;
            let height = imgObj.height;
            
            if (width > maxWidth) {
                height = (maxWidth / width) * height;
                width = maxWidth;
            }
            if (height > maxHeight) {
                width = (maxHeight / height) * width;
                height = maxHeight;
            }
            
            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(imgObj, 0, 0, width, height);
            
            document.getElementById('canvasContainer').style.display = 'block';
            selections = [];
            imageAnalyzedAreas = [];
            document.getElementById('photoSelectedFoods').style.display = 'none';
            document.getElementById('resultCard').style.display = 'none';
        };
        imgObj.src = e.target.result;
    };
    fileReader.onerror = function() {
        alert('图片读取失败，请重试');
    };
    fileReader.readAsDataURL(file);
}

function clearSelections() {
    selections = [];
    imageAnalyzedAreas = [];
    redrawCanvas();
    document.getElementById('photoSelectedFoods').style.display = 'none';
    document.getElementById('photoFoodList').innerHTML = '';
}

function analyzeImage() {
    if (selections.length === 0) {
        alert('请先在图片上框选食物区域');
        return;
    }

    imageAnalyzedAreas = [];
    const totalPixels = canvas.width * canvas.height;
    
    selections.forEach((selection, index) => {
        const x = Math.max(0, Math.floor(selection.x));
        const y = Math.max(0, Math.floor(selection.y));
        const w = Math.min(Math.floor(selection.width), canvas.width - x);
        const h = Math.min(Math.floor(selection.height), canvas.height - y);
        
        if (w <= 0 || h <= 0) return;
        
        let imageData;
        try {
            imageData = ctx.getImageData(x, y, w, h);
        } catch(e) {
            console.error('获取图像数据失败:', e);
            return;
        }
        
        const colorAnalysis = analyzeColorWithCorrection(imageData);
        const matchedFood = matchFoodByColor(colorAnalysis);
        const areaPixels = w * h;
        const volumeRatio = areaPixels / totalPixels;
        const estimatedVolume = Math.max(30, Math.min(300, Math.round(volumeRatio * 500 * (matchedFood.density || 1))));
        
        imageAnalyzedAreas.push({
            id: selection.id,
            selection: selection,
            colorAnalysis: colorAnalysis,
            food: matchedFood,
            volume: estimatedVolume,
            areaPixels: areaPixels
        });
    });

    imageAnalyzedAreas = mergeFoodAreas(imageAnalyzedAreas);
    redrawCanvas();
    renderPhotoAnalyzedFoods();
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
    const isPureColor = dynamicRange === 0;
    const isLowLight = !isPureColor && (brightness < 80 || dynamicRange < 30);
    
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
        rawBrightness: (totalR + totalG + totalB) / 3 / count
    };
}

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

function matchFoodByColor(color) {
    const hue = color.hue;
    const saturation = color.saturation;
    const brightness = color.brightness;
    
    let bestMatch = null;
    let bestScore = Infinity;
    
    const categoryHueRanges = {
        '蔬菜': { min: 75, max: 160, category: '蔬菜' },
        '主食': { min: 35, max: 75, category: '主食' },
        '肉类': { min: 0, max: 35, category: '肉类' },
        '水果': { min: 0, max: 60, category: '水果' },
    };
    
    let detectedCategory = null;
    if (hue >= 75 && hue <= 160 && saturation > 15) {
        detectedCategory = '蔬菜';
    } else if (hue >= 35 && hue <= 75 && brightness > 50) {
        detectedCategory = '主食';
    } else if (hue >= 0 && hue <= 35) {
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
            if (hue >= min && hue <= max) {
                const center = (min + max) / 2;
                let score = Math.abs(hue - center);
                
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

function renderPhotoAnalyzedFoods() {
    const container = document.getElementById('photoFoodList');
    container.innerHTML = '';
    
    imageAnalyzedAreas.forEach((area, index) => {
        const food = area.food;
        const conversion = COOKING_CONVERSION[food.name];
        let equivalentText = '';
        if (conversion) {
            const rawEquivalent = Math.round(area.volume / conversion.rawToCooked);
            equivalentText = `<p style="font-size: 10px; color: #888;">(折合生食: ${rawEquivalent}g · 热量按熟食计算)</p>`;
        }
        
        const colorInfo = area.colorAnalysis;
        const lowLightHint = colorInfo && colorInfo.isLowLight ? ' ⚠️光线不足已校正' : '';
        
        const item = document.createElement('div');
        item.className = 'selected-food-item';
        item.innerHTML = `
            <div class="selected-food-info">
                <h4>${food.name}${lowLightHint}</h4>
                <p>${food.category} · ${area.volume}g(熟食) · ${Math.round((food.calories * area.volume) / 100)}kcal</p>
                ${equivalentText}
                <p style="font-size: 10px; color: #aaa; margin-top: 2px;">H=${Math.round(colorInfo.hue)}°, S=${Math.round(colorInfo.saturation)}%, L=${Math.round(colorInfo.brightness)}%</p>
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
                <input type="number" value="${area.volume}" min="10" max="1000" style="width: 70px; padding: 8px; border-radius: 6px; border: 1px solid #ddd; font-size: 13px;" onchange="updatePhotoVolume(${index}, this.value)">
                <button class="remove-btn" onclick="removePhotoFood(${index})">×</button>
            </div>
        `;
        container.appendChild(item);
    });
    
    document.getElementById('photoSelectedFoods').style.display = imageAnalyzedAreas.length > 0 ? 'block' : 'none';
}

function updatePhotoVolume(index, value) {
    if (imageAnalyzedAreas[index]) {
        imageAnalyzedAreas[index].volume = parseInt(value) || 100;
        renderPhotoAnalyzedFoods();
    }
}

function removePhotoFood(index) {
    const area = imageAnalyzedAreas[index];
    if (area && area.selection) {
        selections = selections.filter(s => s.id !== area.selection.id);
    }
    imageAnalyzedAreas.splice(index, 1);
    redrawCanvas();
    renderPhotoAnalyzedFoods();
}

function renderFoodCategories() {
    const container = document.getElementById('foodCategories');
    container.innerHTML = '';
    
    allCategories.forEach(category => {
        const categoryDiv = document.createElement('div');
        categoryDiv.className = 'food-category';
        
        const foodsInCategory = allFoods.filter(f => f.category === category);
        
        let foodItemsHtml = foodsInCategory.map(food => {
            const selected = currentFoods.find(f => f.id === food.id);
            return `<div class="food-item ${selected ? 'selected' : ''}" onclick="toggleFoodSelection(${food.id})">${food.name}</div>`;
        }).join('');
        
        categoryDiv.innerHTML = `
            <div class="food-category-title">${category}</div>
            <div class="food-list">
                ${foodItemsHtml}
            </div>
        `;
        container.appendChild(categoryDiv);
    });
}

function toggleFoodSelection(foodId) {
    const food = allFoods.find(f => f.id === foodId);
    if (!food) return;
    
    const existingIndex = currentFoods.findIndex(f => f.id === foodId);
    
    if (existingIndex >= 0) {
        currentFoods.splice(existingIndex, 1);
        selectedFoodForSelect = null;
        document.getElementById('volumeControl').style.display = 'none';
    } else {
        selectedFoodForSelect = food;
        document.getElementById('volumeControl').style.display = 'flex';
        const volume = parseInt(document.getElementById('volumeSlider').value);
        
        const existingSameFood = currentFoods.find(f => f.id === foodId);
        if (existingSameFood) {
            existingSameFood.volume += volume;
        } else {
            currentFoods.push({ ...food, volume: volume });
        }
    }
    
    renderFoodCategories();
    renderSelectedFoods();
}

function updateVolumeValue() {
    const value = document.getElementById('volumeSlider').value;
    document.getElementById('volumeValue').textContent = value + 'g';
    
    if (selectedFoodForSelect) {
        const existing = currentFoods.find(f => f.id === selectedFoodForSelect.id);
        if (existing) {
            existing.volume = parseInt(value);
            renderSelectedFoods();
        }
    }
}

function renderSelectedFoods() {
    const container = document.getElementById('selectFoodList');
    container.innerHTML = '';
    
    currentFoods.forEach((food, index) => {
        const conversion = COOKING_CONVERSION[food.name];
        let equivalentText = '';
        if (conversion) {
            const rawEquivalent = Math.round(food.volume / conversion.rawToCooked);
            equivalentText = `<p style="font-size: 10px; color: #888;">(折合生食: ${rawEquivalent}g)</p>`;
        }
        
        const item = document.createElement('div');
        item.className = 'selected-food-item';
        item.innerHTML = `
            <div class="selected-food-info">
                <h4>${food.name}</h4>
                <p>${food.category} · ${food.volume}g(熟食) · ${Math.round((food.calories * food.volume) / 100)}kcal</p>
                ${equivalentText}
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
                <input type="number" value="${food.volume}" min="10" max="1000" style="width: 70px; padding: 8px; border-radius: 6px; border: 1px solid #ddd; font-size: 13px;" onchange="updateSelectVolume(${index}, this.value)">
                <button class="remove-btn" onclick="removeSelectFood(${index})">×</button>
            </div>
        `;
        container.appendChild(item);
    });
    
    document.getElementById('selectSelectedFoods').style.display = currentFoods.length > 0 ? 'block' : 'none';
}

function updateSelectVolume(index, value) {
    if (currentFoods[index]) {
        currentFoods[index].volume = parseInt(value) || 100;
        renderSelectedFoods();
    }
}

function removeSelectFood(index) {
    const food = currentFoods[index];
    if (selectedFoodForSelect && selectedFoodForSelect.id === food.id) {
        selectedFoodForSelect = null;
        document.getElementById('volumeControl').style.display = 'none';
    }
    currentFoods.splice(index, 1);
    renderFoodCategories();
    renderSelectedFoods();
}

function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    
    const clickedTab = event.target;
    const parentTab = clickedTab.closest('.tab');
    if (parentTab) parentTab.classList.add('active');
    document.getElementById(`${tabName}-tab`).classList.add('active');
    
    if (tabName === 'logs') {
        loadLogs();
    } else if (tabName === 'dashboard') {
        loadDashboard();
    } else if (tabName === 'profile') {
        loadWeightRecords();
        loadGoals();
        renderAllergenList();
    }
}

async function loadDashboard() {
    const container = document.getElementById('dashboardContent');
    
    try {
        const response = await fetch(`${API_BASE}/api/dashboard`);
        const data = await response.json();
        
        if (!data.goal) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>请先设置饮食目标</p>
                    <p style="font-size: 12px; margin-top: 5px;">点击"设置"Tab进行配置</p>
                </div>
            `;
            return;
        }
        
        const summary = data.summary;
        const goal = data.goal;
        
        container.innerHTML = `
            <div class="summary-card">
                <div class="summary-title">🎯 ${goal.goal_type}目标</div>
                <div class="summary-grid">
                    <div class="summary-item">
                        <div class="summary-value">${summary.calories}<span style="font-size: 10px;">/${goal.calories}</span></div>
                        <div class="summary-label">热量(kcal)</div>
                    </div>
                    <div class="summary-item">
                        <div class="summary-value">${summary.protein}<span style="font-size: 10px;">/${goal.protein}</span></div>
                        <div class="summary-label">蛋白质(g)</div>
                    </div>
                    <div class="summary-item">
                        <div class="summary-value">${summary.carbs}<span style="font-size: 10px;">/${goal.carbs}</span></div>
                        <div class="summary-label">碳水(g)</div>
                    </div>
                    <div class="summary-item">
                        <div class="summary-value">${summary.fat}<span style="font-size: 10px;">/${goal.fat}</span></div>
                        <div class="summary-label">脂肪(g)</div>
                    </div>
                </div>
            </div>
            
            <div class="card-title" style="font-size: 14px;">📊 目标进度</div>
            
            <div>
                <div class="progress-label">
                    <span>热量</span>
                    <span>${summary.calories}/${goal.calories} kcal (${data.calorieProgress}%)</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill calories" style="width: ${data.calorieProgress}%"></div>
                </div>
            </div>
            
            <div>
                <div class="progress-label">
                    <span>蛋白质</span>
                    <span>${summary.protein}/${goal.protein} g</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill protein" style="width: ${Math.min(100, (summary.protein / goal.protein) * 100)}%"></div>
                </div>
            </div>
            
            <div>
                <div class="progress-label">
                    <span>碳水化合物</span>
                    <span>${summary.carbs}/${goal.carbs} g</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill carbs" style="width: ${Math.min(100, (summary.carbs / goal.carbs) * 100)}%"></div>
                </div>
            </div>
            
            <div>
                <div class="progress-label">
                    <span>脂肪</span>
                    <span>${summary.fat}/${goal.fat} g</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill fat" style="width: ${Math.min(100, (summary.fat / goal.fat) * 100)}%"></div>
                </div>
            </div>
            
            ${data.latestWeight ? `
            <div class="stat-row">
                <span class="stat-label">🏋️ 最新体重</span>
                <span class="stat-value">${data.latestWeight.weight} kg</span>
            </div>
            <div class="stat-row">
                <span class="stat-label">📅 记录日期</span>
                <span class="stat-value">${data.latestWeight.date}</span>
            </div>
            ` : ''}
            
            ${data.weeklyData.length > 0 ? `
            <div class="card-title" style="font-size: 14px; margin-top: 15px;">📅 近7天热量</div>
            <div class="trend-chart">
                ${data.weeklyData.map(d => {
                    const maxCal = Math.max(...data.weeklyData.map(x => x.calories || 1));
                    const height = ((d.calories || 0) / maxCal) * 100;
                    const day = new Date(d.date).getDate();
                    return `
                        <div class="trend-bar calorie" style="height: ${height}%; min-height: 4px;">
                            <div class="trend-tooltip">${d.calories || 0} kcal</div>
                        </div>
                    `;
                }).join('')}
            </div>
            <div style="display: flex; justify-content: space-between; padding: 0 5px;">
                ${data.weeklyData.map(d => `<span class="trend-label">${new Date(d.date).getDate()}</span>`).join('')}
            </div>
            ` : ''}
        `;
    } catch (error) {
        console.error('加载仪表盘失败:', error);
        container.innerHTML = `<div class="empty-state">加载失败</div>`;
    }
}

async function calculateFromPhoto() {
    if (imageAnalyzedAreas.length === 0) {
        alert('请先分析图片中的食物');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/calculate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                imageAnalyzedAreas: imageAnalyzedAreas.map(area => ({
                    food: area.food,
                    volume: area.volume
                }))
            })
        });
        
        const result = await response.json();
        renderResult(result);
    } catch (error) {
        console.error('计算失败:', error);
        alert('计算失败，请重试');
    }
}

async function calculateFromSelection() {
    if (currentFoods.length === 0) {
        alert('请先选择食物');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/calculate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ foods: currentFoods })
        });
        
        const result = await response.json();
        renderResult(result);
    } catch (error) {
        console.error('计算失败:', error);
        alert('计算失败，请重试');
    }
}

function renderResult(result) {
    document.getElementById('totalCalories').textContent = result.total.calories;
    document.getElementById('totalProtein').textContent = result.total.protein;
    document.getElementById('totalCarbs').textContent = result.total.carbs;
    document.getElementById('totalFat').textContent = result.total.fat;
    
    const detailsContainer = document.getElementById('resultDetails');
    detailsContainer.innerHTML = '<div class="card-title" style="font-size: 14px;">📋 详细信息</div>';
    
    result.details.forEach(detail => {
        const item = document.createElement('div');
        item.className = 'detail-item';
        const allergenBadges = detail.allergens ? detail.allergens.split(',').map(a => `<span class="allergen-badge">${a.trim()}</span>`).join('') : '';
        item.innerHTML = `
            <div>
                <div class="detail-name">${detail.name} (${detail.volume}g熟食)</div>
                <div style="font-size: 11px; color: #aaa;">蛋白质${detail.protein}g · 碳水${detail.carbs}g · 脂肪${detail.fat}g</div>
                ${allergenBadges}
            </div>
            <div class="detail-value">${detail.calories} kcal</div>
        `;
        detailsContainer.appendChild(item);
    });
    
    document.getElementById('resultCard').style.display = 'block';
    document.getElementById('resultCard').scrollIntoView({ behavior: 'smooth' });
}

async function checkAllergensAndSave(data) {
    try {
        const checkRes = await fetch(`${API_BASE}/api/check-allergens`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const checkResult = await checkRes.json();
        
        if (!checkResult.safe && checkResult.warnings.length > 0) {
            const warningText = checkResult.warnings.map(w => 
                `⚠️ ${w.food} 含有: ${w.allergens.join(', ')}`
            ).join('\n');
            
            const confirmed = confirm(`检测到过敏原!\n\n${warningText}\n\n确定要保存吗?`);
            if (!confirmed) return false;
        }
        
        return true;
    } catch (error) {
        console.error('过敏原检查失败:', error);
        return true;
    }
}

async function saveFromPhoto() {
    if (imageAnalyzedAreas.length === 0) {
        alert('没有可保存的食物数据');
        return;
    }
    
    const data = {
        imageAnalyzedAreas: imageAnalyzedAreas.map(area => ({
            food: area.food,
            volume: area.volume
        }))
    };
    
    const canSave = await checkAllergensAndSave(data);
    if (!canSave) return;
    
    try {
        await fetch(`${API_BASE}/api/logs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        alert('✅ 饮食记录已保存!');
        clearSelections();
        document.getElementById('resultCard').style.display = 'none';
        document.getElementById('photoInput').value = '';
        document.getElementById('canvasContainer').style.display = 'none';
        releaseImageResources();
    } catch (error) {
        console.error('保存失败:', error);
        alert('保存失败，请重试');
    }
}

async function saveFromSelection() {
    if (currentFoods.length === 0) {
        alert('没有可保存的食物数据');
        return;
    }
    
    const data = { foods: currentFoods };
    const canSave = await checkAllergensAndSave(data);
    if (!canSave) return;
    
    try {
        await fetch(`${API_BASE}/api/logs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        alert('✅ 饮食记录已保存!');
        currentFoods = [];
        selectedFoodForSelect = null;
        renderFoodCategories();
        renderSelectedFoods();
        document.getElementById('volumeControl').style.display = 'none';
        document.getElementById('resultCard').style.display = 'none';
    } catch (error) {
        console.error('保存失败:', error);
        alert('保存失败，请重试');
    }
}

async function loadLogs() {
    const date = document.getElementById('datePicker').value;
    
    try {
        const [summaryRes, logsRes] = await Promise.all([
            fetch(`${API_BASE}/api/logs/summary?date=${date}`),
            fetch(`${API_BASE}/api/logs?date=${date}`)
        ]);
        
        const summary = await summaryRes.json();
        const logs = await logsRes.json();
        
        renderDailySummary(summary);
        renderLogsList(logs);
    } catch (error) {
        console.error('加载记录失败:', error);
    }
}

function renderDailySummary(summary) {
    const container = document.getElementById('dailySummary');
    
    if (summary.total.calories === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>今天还没有记录饮食</p>
                <p style="font-size: 12px; margin-top: 5px;">快去添加你的第一餐吧! 🍽️</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <div class="summary-card">
            <div class="summary-title">📅 ${summary.date} 总摄入</div>
            <div class="summary-grid">
                <div class="summary-item">
                    <div class="summary-value">${summary.total.calories}</div>
                    <div class="summary-label">热量(kcal)</div>
                </div>
                <div class="summary-item">
                    <div class="summary-value">${summary.total.protein}</div>
                    <div class="summary-label">蛋白质(g)</div>
                </div>
                <div class="summary-item">
                    <div class="summary-value">${summary.total.carbs}</div>
                    <div class="summary-label">碳水(g)</div>
                </div>
                <div class="summary-item">
                    <div class="summary-value">${summary.total.fat}</div>
                    <div class="summary-label">脂肪(g)</div>
                </div>
            </div>
        </div>
    `;
}

function renderLogsList(logs) {
    const container = document.getElementById('logsList');
    
    if (logs.length === 0) {
        container.innerHTML = '';
        return;
    }
    
    container.innerHTML = '<div class="card-title" style="font-size: 14px; margin-top: 10px;">📝 详细记录</div>';
    
    logs.forEach(log => {
        const item = document.createElement('div');
        item.className = 'log-item';
        const time = new Date(log.created_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        item.innerHTML = `
            <div class="log-info">
                <h4>${log.food_name}</h4>
                <p>${log.category} · ${log.volume}g · ${time} · 蛋白质${Number(log.protein).toFixed(1)}g</p>
            </div>
            <div style="display: flex; align-items: center; gap: 15px;">
                <div class="log-calories">${log.calories} kcal</div>
                <button class="remove-btn" onclick="deleteLog(${log.id})">×</button>
            </div>
        `;
        container.appendChild(item);
    });
}

async function deleteLog(logId) {
    if (!confirm('确定要删除这条记录吗?')) return;
    
    try {
        await fetch(`${API_BASE}/api/logs/${logId}`, { method: 'DELETE' });
        loadLogs();
    } catch (error) {
        console.error('删除失败:', error);
        alert('删除失败，请重试');
    }
}

async function startScanner() {
    if (codeReader) {
        stopScanner();
    }
    
    document.getElementById('scannerStatus').textContent = '正在启动摄像头...';
    document.getElementById('barcodeOverlay').style.display = 'flex';
    
    try {
        if (!window.BrowserMultiFormatReader) {
            throw new Error('ZXing库未加载');
        }
        
        codeReader = new window.BrowserMultiFormatReader();
        await codeReader.decodeFromVideoDevice(null, 'barcodeVideo', (result, err) => {
            if (result) {
                handleBarcodeResult(result.getText());
            }
            if (err && !(err instanceof window.NotFoundException)) {
                console.error('扫描错误:', err);
            }
        });
        
        document.getElementById('scannerStatus').textContent = '将条形码对准扫描线';
    } catch (error) {
        console.error('启动扫描失败:', error);
        document.getElementById('scannerStatus').textContent = '摄像头启动失败，请手动输入条形码';
        document.getElementById('barcodeOverlay').style.display = 'none';
    }
}

function stopScanner() {
    if (codeReader) {
        codeReader.reset();
        codeReader = null;
    }
    document.getElementById('barcodeOverlay').style.display = 'none';
    document.getElementById('scannerStatus').textContent = '扫描已停止';
}

async function handleBarcodeResult(barcode) {
    stopScanner();
    document.getElementById('barcodeInput').value = barcode;
    await lookupBarcode(barcode);
}

async function lookupBarcode(barcode) {
    const barcodeValue = barcode || document.getElementById('barcodeInput').value;
    
    if (!barcodeValue) {
        alert('请输入条形码');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/barcode/${barcodeValue}`);
        const result = await response.json();
        
        if (result.success) {
            displayBarcodeResult(result.food);
        } else {
            alert('未找到该条形码对应的食物，您可以手动添加');
            document.getElementById('barcodeResult').style.display = 'none';
        }
    } catch (error) {
        console.error('查询条形码失败:', error);
        alert('查询失败，请重试');
    }
}

function displayBarcodeResult(food) {
    currentBarcodeFood = food;
    const container = document.getElementById('barcodeFoodInfo');
    const allergens = food.allergens ? food.allergens.split(',').map(a => a.trim()).filter(a => a) : [];
    const allergenBadges = allergens.map(a => `<span class="allergen-badge">${a}</span>`).join('');
    
    container.innerHTML = `
        <div class="selected-food-item">
            <div class="selected-food-info">
                <h4>${food.name}</h4>
                <p>${food.brand || ''} · ${food.category || ''}</p>
                <p>${food.calories} kcal/${food.serving_size}${food.serving_unit || 'g'}</p>
                <p style="font-size: 11px; color: #888;">蛋白质${food.protein}g · 碳水${food.carbs}g · 脂肪${food.fat}g</p>
                ${allergenBadges}
            </div>
        </div>
    `;
    
    document.getElementById('barcodeServing').value = `${food.serving_size}${food.serving_unit || 'g'}/份`;
    document.getElementById('barcodeQuantity').value = 1;
    document.getElementById('barcodeResult').style.display = 'block';
}

async function addBarcodeFood() {
    if (!currentBarcodeFood) {
        alert('请先扫描或查询条形码');
        return;
    }
    
    const quantity = parseFloat(document.getElementById('barcodeQuantity').value) || 1;
    const volume = currentBarcodeFood.serving_size * quantity;
    
    const food = {
        ...currentBarcodeFood,
        name: currentBarcodeFood.name,
        category: currentBarcodeFood.category || '包装食品',
        calories: currentBarcodeFood.calories,
        protein: currentBarcodeFood.protein,
        carbs: currentBarcodeFood.carbs,
        fat: currentBarcodeFood.fat,
        volume: volume
    };
    
    const data = { foods: [food] };
    const canSave = await checkAllergensAndSave(data);
    if (!canSave) return;
    
    try {
        await fetch(`${API_BASE}/api/logs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        alert(`✅ 已添加 ${food.name} (${volume}${food.serving_unit || 'g'})`);
        document.getElementById('barcodeResult').style.display = 'none';
        document.getElementById('barcodeInput').value = '';
    } catch (error) {
        console.error('保存失败:', error);
        alert('保存失败，请重试');
    }
}

async function recordWeight() {
    const weight = parseFloat(document.getElementById('weightInput').value);
    
    if (!weight || weight < 20 || weight > 300) {
        alert('请输入有效的体重 (20-300 kg)');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/weight`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ weight: weight })
        });
        
        const result = await response.json();
        alert(result.message);
        document.getElementById('weightInput').value = '';
        loadWeightRecords();
        loadDashboard();
    } catch (error) {
        console.error('记录体重失败:', error);
        alert('保存失败，请重试');
    }
}

async function loadWeightRecords() {
    const container = document.getElementById('weightList');
    
    try {
        const response = await fetch(`${API_BASE}/api/weight?limit=10`);
        const records = await response.json();
        
        if (records.length === 0) {
            container.innerHTML = `<div class="empty-state" style="padding: 15px; font-size: 12px;">暂无体重记录</div>`;
            return;
        }
        
        container.innerHTML = records.map(record => `
            <div class="weight-item">
                <span class="weight-date">${record.date}</span>
                <span class="weight-value">${record.weight} kg</span>
            </div>
        `).join('');
    } catch (error) {
        console.error('加载体重记录失败:', error);
        container.innerHTML = `<div class="empty-state" style="padding: 15px; font-size: 12px;">加载失败</div>`;
    }
}

async function showTrendModal() {
    const modal = document.getElementById('trendModal');
    const content = document.getElementById('trendModalContent');
    
    modal.classList.add('active');
    content.innerHTML = '<div class="empty-state" style="padding: 20px;">加载中...</div>';
    
    try {
        const response = await fetch(`${API_BASE}/api/weight/trend?days=30`);
        const data = await response.json();
        
        if (data.data.length === 0) {
            content.innerHTML = `
                <div class="empty-state" style="padding: 20px;">
                    <p>暂无体重记录</p>
                    <p style="font-size: 12px; margin-top: 5px;">请先记录至少2次体重以查看趋势</p>
                </div>
            `;
            return;
        }
        
        const stats = data.stats;
        const trendData = data.data;
        
        const maxWeight = Math.max(...trendData.map(d => d.weight || 0));
        const minWeight = Math.min(...trendData.map(d => d.weight || 0));
        const weightRange = maxWeight - minWeight || 1;
        const maxCalories = Math.max(...trendData.map(d => d.calories || 1));
        
        content.innerHTML = `
            <div class="weight-trend-info">
                <div class="weight-trend-item">
                    <div class="weight-trend-value">${stats.firstWeight || '-'}</div>
                    <div class="weight-trend-label">起始体重(kg)</div>
                </div>
                <div class="weight-trend-item">
                    <div class="weight-trend-value ${parseFloat(stats.weightChange) < 0 ? 'positive' : 'negative'}">
                        ${parseFloat(stats.weightChange) >= 0 ? '+' : ''}${stats.weightChange}
                    </div>
                    <div class="weight-trend-label">变化(kg)</div>
                </div>
                <div class="weight-trend-item">
                    <div class="weight-trend-value">${stats.averageDailyCalories || '-'}</div>
                    <div class="weight-trend-label">日均热量</div>
                </div>
            </div>
            
            <div class="card-title" style="font-size: 14px;">📈 体重趋势</div>
            <div class="trend-chart" style="height: 120px;">
                ${trendData.map(d => {
                    const weightNormalized = ((d.weight - minWeight) / weightRange) * 80 + 20;
                    return `
                        <div class="trend-bar" style="height: ${weightNormalized}%;">
                            <div class="trend-tooltip">${d.weight} kg</div>
                        </div>
                    `;
                }).join('')}
            </div>
            <div style="display: flex; justify-content: space-between; padding: 0 5px; overflow: hidden;">
                ${trendData.slice(0, Math.min(trendData.length, 10)).map(d => `<span class="trend-label">${d.date.slice(5)}</span>`).join('')}
            </div>
            
            <div class="card-title" style="font-size: 14px; margin-top: 15px;">🔥 热量摄入</div>
            <div class="trend-chart" style="height: 120px;">
                ${trendData.map(d => {
                    const calNormalized = ((d.calories || 0) / maxCalories) * 80 + 20;
                    return `
                        <div class="trend-bar calorie" style="height: ${calNormalized}%;">
                            <div class="trend-tooltip">${d.calories || 0} kcal</div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    } catch (error) {
        console.error('加载趋势失败:', error);
        content.innerHTML = `<div class="empty-state" style="padding: 20px;">加载失败</div>`;
    }
}

function closeTrendModal() {
    document.getElementById('trendModal').classList.remove('active');
}

async function renderAllergenList() {
    const container = document.getElementById('allergenList');
    
    try {
        const [allRes, userRes] = await Promise.all([
            fetch(`${API_BASE}/api/allergens`),
            fetch(`${API_BASE}/api/user-allergens`)
        ]);
        
        const allAllergensList = await allRes.json();
        const userAllergens = await userRes.json();
        const userAllergenIds = new Set(userAllergens.map(a => a.id));
        
        container.innerHTML = allAllergensList.map(allergen => `
            <label class="checkbox-item ${userAllergenIds.has(allergen.id) ? 'checked' : ''}">
                <input type="checkbox" value="${allergen.id}" ${userAllergenIds.has(allergen.id) ? 'checked' : ''} onchange="toggleAllergenCheckbox(this)">
                ${allergen.name}
            </label>
        `).join('');
    } catch (error) {
        console.error('加载过敏原失败:', error);
    }
}

function toggleAllergenCheckbox(input) {
    const label = input.closest('.checkbox-item');
    if (input.checked) {
        label.classList.add('checked');
    } else {
        label.classList.remove('checked');
    }
}

async function saveAllergens() {
    const checkboxes = document.querySelectorAll('#allergenList input[type="checkbox"]:checked');
    const allergenIds = Array.from(checkboxes).map(cb => parseInt(cb.value));
    
    try {
        await fetch(`${API_BASE}/api/user-allergens`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ allergenIds: allergenIds })
        });
        
        alert('✅ 过敏原设置已保存!');
    } catch (error) {
        console.error('保存过敏原失败:', error);
        alert('保存失败，请重试');
    }
}

async function loadGoals() {
    const container = document.getElementById('goalsList');
    
    try {
        const response = await fetch(`${API_BASE}/api/goals`);
        const goals = await response.json();
        
        if (goals.length === 0) {
            container.innerHTML = `<div class="empty-state" style="padding: 15px; font-size: 12px;">暂无目标，请添加</div>`;
            return;
        }
        
        container.innerHTML = goals.map(goal => `
            <div class="goal-card ${goal.is_active ? 'active' : ''}" onclick="activateGoal(${goal.id})">
                <div class="goal-type">${goal.goal_type} ${goal.is_active ? '✅' : ''}</div>
                <div class="goal-details">
                    热量 ${goal.calories}kcal · 蛋白${goal.protein}g · 碳水${goal.carbs}g · 脂肪${goal.fat}g
                    ${goal.target_weight ? ` · 目标体重${goal.target_weight}kg` : ''}
                </div>
                <button class="remove-btn" style="position: relative; float: right; top: -35px;" onclick="event.stopPropagation(); deleteGoal(${goal.id})">×</button>
            </div>
        `).join('');
    } catch (error) {
        console.error('加载目标失败:', error);
        container.innerHTML = `<div class="empty-state" style="padding: 15px; font-size: 12px;">加载失败</div>`;
    }
}

function showAddGoalModal() {
    document.getElementById('goalModal').classList.add('active');
}

function closeGoalModal() {
    document.getElementById('goalModal').classList.remove('active');
}

async function addNewGoal() {
    const goalType = document.getElementById('newGoalType').value;
    const calories = parseInt(document.getElementById('newGoalCalories').value);
    const protein = parseFloat(document.getElementById('newGoalProtein').value);
    const carbs = parseFloat(document.getElementById('newGoalCarbs').value);
    const fat = parseFloat(document.getElementById('newGoalFat').value);
    const targetWeight = parseFloat(document.getElementById('newGoalWeight').value) || null;
    
    if (!calories || calories < 500 || calories > 10000) {
        alert('请输入有效的热量目标 (500-10000 kcal)');
        return;
    }
    
    try {
        await fetch(`${API_BASE}/api/goals`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                goal_type: goalType,
                calories: calories,
                protein: protein,
                carbs: carbs,
                fat: fat,
                target_weight: targetWeight
            })
        });
        
        alert('✅ 目标已保存!');
        closeGoalModal();
        loadGoals();
        loadDashboard();
    } catch (error) {
        console.error('保存目标失败:', error);
        alert('保存失败，请重试');
    }
}

async function activateGoal(goalId) {
    try {
        await fetch(`${API_BASE}/api/goals/${goalId}/activate`, { method: 'PUT' });
        loadGoals();
        loadDashboard();
    } catch (error) {
        console.error('激活目标失败:', error);
        alert('激活失败，请重试');
    }
}

async function deleteGoal(goalId) {
    if (!confirm('确定要删除这个目标吗?')) return;
    
    try {
        await fetch(`${API_BASE}/api/goals/${goalId}`, { method: 'DELETE' });
        loadGoals();
        loadDashboard();
    } catch (error) {
        console.error('删除目标失败:', error);
        alert('删除失败，请重试');
    }
}
