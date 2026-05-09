const assert = require('assert');
const { TEST_FOODS, TEST_COLOR_SCENARIOS, COOKING_CONVERSION_TESTS } = require('./testData');
const core = require('../src/core');

const testResults = {
    passed: 0,
    failed: 0,
    total: 0,
    tests: []
};

function runTest(name, testFn) {
    testResults.total++;
    try {
        testFn();
        testResults.passed++;
        testResults.tests.push({ name, status: 'PASSED', message: '' });
        console.log(`  ✓ ${name}`);
    } catch (error) {
        testResults.failed++;
        testResults.tests.push({ name, status: 'FAILED', message: error.message });
        console.log(`  ✗ ${name}`);
        console.log(`    Error: ${error.message}`);
    }
}

function assertApproxEqual(actual, expected, tolerance = 5, message = '') {
    const diff = Math.abs(actual - expected);
    if (diff > tolerance) {
        throw new Error(`${message} 期望值 ${expected}, 实际值 ${actual}, 差值 ${diff} 超过容差 ${tolerance}`);
    }
}

function assertInRange(value, min, max, message = '') {
    if (value < min || value > max) {
        throw new Error(`${message} 值 ${value} 不在范围 [${min}, ${max}] 内`);
    }
}

function assertHueInRange(hue, min, max, message = '') {
    if (min <= max) {
        if (hue < min || hue > max) {
            throw new Error(`${message} Hue值 ${hue.toFixed(1)}° 不在范围 [${min}°, ${max}°] 内`);
        }
    } else {
        if (hue < min && hue > max) {
            throw new Error(`${message} Hue值 ${hue.toFixed(1)}° 不在跨0范围 [${min}°, 360°] ∪ [0°, ${max}°] 内`);
        }
    }
}

console.log('\n' + '='.repeat(60));
console.log('智能便当热量估算 - 自动化测试套件');
console.log('='.repeat(60) + '\n');

console.log('📊 测试 1: RGB转HSL颜色空间转换');
console.log('-'.repeat(40));

runTest('纯红色 RGB(255,0,0) 应该 Hue=0°', () => {
    const result = core.rgbToHsl(255, 0, 0);
    assert.strictEqual(Math.round(result.hue), 0, 'Hue 应该为 0°');
    assert.strictEqual(Math.round(result.saturation), 100, '饱和度应该为 100%');
    assert.strictEqual(Math.round(result.lightness), 50, '亮度应该为 50%');
});

runTest('纯绿色 RGB(0,255,0) 应该 Hue=120°', () => {
    const result = core.rgbToHsl(0, 255, 0);
    assert.strictEqual(Math.round(result.hue), 120, 'Hue 应该为 120°');
});

runTest('纯蓝色 RGB(0,0,255) 应该 Hue=240°', () => {
    const result = core.rgbToHsl(0, 0, 255);
    assert.strictEqual(Math.round(result.hue), 240, 'Hue 应该为 240°');
});

runTest('白色 RGB(255,255,255) 饱和度为0%', () => {
    const result = core.rgbToHsl(255, 255, 255);
    assert.strictEqual(Math.round(result.saturation), 0, '白色饱和度应该为 0%');
    assert.strictEqual(Math.round(result.lightness), 100, '白色亮度应该为 100%');
});

runTest('灰色 RGB(128,128,128) 饱和度为0%', () => {
    const result = core.rgbToHsl(128, 128, 128);
    assert.strictEqual(Math.round(result.saturation), 0, '灰色饱和度应该为 0%');
    assert.strictEqual(Math.round(result.lightness), 50, '灰色亮度应该为 50%');
});

console.log('\n📸 测试 2: 光线补偿与颜色分析准确性');
console.log('-'.repeat(40));

console.log('\n  正常光线场景:');
const normal = TEST_COLOR_SCENARIOS.normalLight;

runTest('正常光线-绿色蔬菜(青菜类)颜色分析', () => {
    const imageData = core.createImageDataMock(normal.greenVegetable.r, normal.greenVegetable.g, normal.greenVegetable.b);
    const result = core.analyzeColorWithCorrection(imageData);
    
    assert.strictEqual(result.isLowLight, false, '正常光线不应该标记为低光');
    assertInRange(result.hue, 100, 140, 'Hue');
    assertInRange(result.saturation, 30, 70, '饱和度');
    assert.strictEqual(result.category, undefined, '结果不应包含category字段');
});

runTest('正常光线-白色米饭颜色分析', () => {
    const imageData = core.createImageDataMock(normal.whiteRice.r, normal.whiteRice.g, normal.whiteRice.b);
    const result = core.analyzeColorWithCorrection(imageData);
    
    assert.strictEqual(result.isLowLight, false, '正常光线不应该标记为低光');
    assertInRange(result.hue, 30, 60, 'Hue');
    assertInRange(result.saturation, 0, 40, '饱和度');
});

runTest('正常光线-红色肉类颜色分析', () => {
    const imageData = core.createImageDataMock(normal.redMeat.r, normal.redMeat.g, normal.redMeat.b);
    const result = core.analyzeColorWithCorrection(imageData);
    
    assert.strictEqual(result.isLowLight, false, '正常光线不应该标记为低光');
    assertInRange(result.hue, 0, 20, 'Hue');
});

console.log('\n  低光线场景 (关键修复验证):');
const low = TEST_COLOR_SCENARIOS.lowLight;

runTest('低光线-绿色蔬菜正确检测为低光', () => {
    const imageData = core.createImageDataMock(low.greenVegetable.r, low.greenVegetable.g, low.greenVegetable.b);
    const result = core.analyzeColorWithCorrection(imageData);
    
    assert.strictEqual(result.isLowLight, true, '低光线应该标记为低光');
    console.log(`    原始亮度: ${result.originalBrightness.toFixed(1)}, 动态范围: ${result.dynamicRange.toFixed(1)}`);
    console.log(`    校正后颜色: RGB(${result.r},${result.g},${result.b})`);
});

runTest('低光线-绿色蔬菜校正后保持绿色系', () => {
    const imageData = core.createImageDataMock(low.greenVegetable.r, low.greenVegetable.g, low.greenVegetable.b);
    const result = core.analyzeColorWithCorrection(imageData);
    
    assertInRange(result.hue, 80, 160, '低光校正后Hue应该保持绿色范围');
    console.log(`    校正后Hue: ${result.hue.toFixed(1)}°`);
});

runTest('低光线-米饭校正后保持高亮度特征', () => {
    const imageData = core.createImageDataMock(low.whiteRice.r, low.whiteRice.g, low.whiteRice.b);
    const result = core.analyzeColorWithCorrection(imageData);
    
    assert.strictEqual(result.isLowLight, true, '低光米饭应该标记为低光');
    assertInRange(result.brightness, 40, 80, '校正后亮度应该提升');
});

runTest('低光线-肉类校正后保持红色系', () => {
    const imageData = core.createImageDataMock(low.redMeat.r, low.redMeat.g, low.redMeat.b);
    const result = core.analyzeColorWithCorrection(imageData);
    
    assert.strictEqual(result.isLowLight, true, '低光肉类应该标记为低光');
    assertHueInRange(result.hue, 350, 50, '校正后应该保持红色范围');
});

console.log('\n🎯 测试 3: 颜色匹配食物分类准确性');
console.log('-'.repeat(40));

runTest('正常光线绿色正确匹配为蔬菜(清炒白菜)', () => {
    const imageData = core.createImageDataMock(80, 160, 80);
    const colorAnalysis = core.analyzeColorWithCorrection(imageData);
    const matched = core.matchFoodByColor(colorAnalysis, TEST_FOODS);
    
    assert.strictEqual(matched.category, '蔬菜', `应该匹配到蔬菜类，实际: ${matched.name}(${matched.category})`);
    console.log(`    匹配结果: ${matched.name}`);
});

runTest('正常光线黄色正确匹配为主食(白米饭)', () => {
    const imageData = core.createImageDataMock(230, 220, 200);
    const colorAnalysis = core.analyzeColorWithCorrection(imageData);
    const matched = core.matchFoodByColor(colorAnalysis, TEST_FOODS);
    
    assert.strictEqual(matched.category, '主食', `应该匹配到主食类，实际: ${matched.name}(${matched.category})`);
    console.log(`    匹配结果: ${matched.name}`);
});

runTest('正常光线红色正确匹配为肉类(牛肉/猪肉)', () => {
    const imageData = core.createImageDataMock(180, 80, 80);
    const colorAnalysis = core.analyzeColorWithCorrection(imageData);
    const matched = core.matchFoodByColor(colorAnalysis, TEST_FOODS);
    
    assert.strictEqual(matched.category, '肉类', `应该匹配到肉类，实际: ${matched.name}(${matched.category})`);
    console.log(`    匹配结果: ${matched.name}`);
});

console.log('\n  低光线匹配验证 (Bug#1修复验证):');

runTest('【关键】低光线绿色蔬菜不会被误识别为肉类', () => {
    const imageData = core.createImageDataMock(25, 50, 25);
    const colorAnalysis = core.analyzeColorWithCorrection(imageData);
    const matched = core.matchFoodByColor(colorAnalysis, TEST_FOODS);
    
    assert.notStrictEqual(matched.category, '肉类', `低光蔬菜不应该被识别为肉类!`);
    assert.strictEqual(matched.category, '蔬菜', `低光蔬菜应该匹配到蔬菜类，实际: ${matched.name}(${matched.category})`);
    console.log(`    匹配结果: ${matched.name} (${matched.category}) ✓`);
});

runTest('低光线深色肉类仍能正确识别', () => {
    const imageData = core.createImageDataMock(65, 25, 25);
    const colorAnalysis = core.analyzeColorWithCorrection(imageData);
    const matched = core.matchFoodByColor(colorAnalysis, TEST_FOODS);
    
    assert.strictEqual(matched.category, '肉类', `低光肉类应该匹配到肉类，实际: ${matched.name}(${matched.category})`);
    console.log(`    匹配结果: ${matched.name}`);
});

console.log('\n🍚 测试 4: 生熟重量换算 (Bug#2修复验证)');
console.log('-'.repeat(40));

COOKING_CONVERSION_TESTS.forEach(test => {
    runTest(`生熟换算: ${test.food} ${test.cookedWeight}g熟食`, () => {
        const result = core.calculateCookingConversion(test.food, test.cookedWeight);
        
        if (test.food === '未知食物') {
            assert.strictEqual(result.hasConversion, false, '未知食物不应该有换算系数');
        } else {
            assert.strictEqual(result.hasConversion, true, `${test.food}应该有换算系数`);
            assert.strictEqual(result.rawEquivalent, test.expectedRaw, 
                `折合生食重量错误: 期望${test.expectedRaw}g, 实际${result.rawEquivalent}g`);
            assert.strictEqual(result.cookedWeight, test.cookedWeight, '熟食重量应该保持不变');
        }
        
        console.log(`    ${test.cookedWeight}g熟食 ≈ ${result.rawEquivalent}g生食`);
        console.log(`    换算系数: ×${result.rawToCooked}`);
    });
});

runTest('米饭生熟换算准确性验证 (100g生米≈230g熟饭)', () => {
    const result = core.calculateCookingConversion('白米饭', 230);
    
    assert.strictEqual(result.rawEquivalent, 100, '230g熟饭应该折合100g生米');
    assert.strictEqual(result.rawToCooked, 2.3, '米饭生熟系数应为2.3');
});

runTest('白菜生熟换算准确性验证 (100g生菜≈30g熟菜)', () => {
    const result = core.calculateCookingConversion('清炒白菜', 30);
    
    assert.strictEqual(result.rawEquivalent, 100, '30g熟白菜应该折合100g生菜');
    assert.strictEqual(result.rawToCooked, 0.3, '白菜生熟系数应为0.3');
});

runTest('营养计算使用熟食重量 (数据库按熟食存储)', () => {
    const rice = TEST_FOODS.find(f => f.name === '白米饭');
    const result = core.calculateNutrition(rice, 230);
    
    const expectedCalories = Math.round((130 * 230) / 100);
    assert.strictEqual(result.calories, expectedCalories, '热量应该按熟食重量计算');
    assert.strictEqual(result.cookingConversion.rawEquivalent, 100, '但显示折合生食100g');
    console.log(`    230g熟食(白米饭) = ${result.calories}kcal (折合100g生米)`);
});

console.log('\n🔄 测试 5: 食物去重合并 (Bug#3修复验证)');
console.log('-'.repeat(40));

runTest('相同食物两次框选应该合并为一条', () => {
    const rice = TEST_FOODS.find(f => f.name === '白米饭');
    
    const areas = [
        { food: rice, volume: 100, areaPixels: 5000, selection: { id: 1 } },
        { food: rice, volume: 150, areaPixels: 7500, selection: { id: 2 } }
    ];
    
    const merged = core.mergeFoodAreas(areas);
    
    assert.strictEqual(merged.length, 1, '相同食物应该合并为1条');
    assert.strictEqual(merged[0].volume, 250, '体积应该累加 100+150=250');
    console.log(`    合并后: ${merged[0].food.name}, 体积: ${merged[0].volume}g`);
});

runTest('不同食物不应该合并', () => {
    const rice = TEST_FOODS.find(f => f.name === '白米饭');
    const meat = TEST_FOODS.find(f => f.name === '牛肉');
    
    const areas = [
        { food: rice, volume: 100, areaPixels: 5000 },
        { food: meat, volume: 100, areaPixels: 5000 }
    ];
    
    const merged = core.mergeFoodAreas(areas);
    
    assert.strictEqual(merged.length, 2, '不同食物不应该合并');
});

runTest('多次框选同一食物体积累加验证', () => {
    const cabbage = TEST_FOODS.find(f => f.name === '清炒白菜');
    
    const areas = [
        { food: cabbage, volume: 50, areaPixels: 2000 },
        { food: cabbage, volume: 50, areaPixels: 2000 },
        { food: cabbage, volume: 50, areaPixels: 2000 }
    ];
    
    const merged = core.mergeFoodAreas(areas);
    
    assert.strictEqual(merged.length, 1, '3次框选同一食物应合并为1条');
    assert.strictEqual(merged[0].volume, 150, '体积应该累加 50×3=150');
});

runTest('合并时保留最大选区', () => {
    const rice = TEST_FOODS.find(f => f.name === '白米饭');
    const smallSelection = { id: 1, x: 0, y: 0, width: 50, height: 50 };
    const largeSelection = { id: 2, x: 0, y: 0, width: 100, height: 100 };
    
    const areas = [
        { food: rice, volume: 50, areaPixels: 2500, selection: smallSelection },
        { food: rice, volume: 100, areaPixels: 10000, selection: largeSelection }
    ];
    
    const merged = core.mergeFoodAreas(areas);
    
    assert.strictEqual(merged[0].selection.id, 2, '应该保留像素数更大的选区');
    assert.strictEqual(merged[0].volume, 150, '体积应该累加');
});

console.log('\n🧮 测试 6: 营养计算准确性');
console.log('-'.repeat(40));

runTest('白米饭100g营养计算', () => {
    const rice = TEST_FOODS.find(f => f.name === '白米饭');
    const result = core.calculateNutrition(rice, 100);
    
    assert.strictEqual(result.calories, 130, '100g米饭应该是130kcal');
    assert.strictEqual(result.protein, 2.6, '蛋白质应该是2.6g');
    assert.strictEqual(result.carbs, 28.0, '碳水应该是28.0g');
    assert.strictEqual(result.fat, 0.3, '脂肪应该是0.3g');
});

runTest('鸡胸肉200g营养计算', () => {
    const chicken = TEST_FOODS.find(f => f.name === '鸡胸肉');
    const result = core.calculateNutrition(chicken, 200);
    
    assert.strictEqual(result.calories, 330, '200g鸡胸肉应该是330kcal');
    assert.strictEqual(result.protein, 62.0, '蛋白质应该是62.0g');
});

runTest('多种食物总营养计算', () => {
    const rice = TEST_FOODS.find(f => f.name === '白米饭');
    const chicken = TEST_FOODS.find(f => f.name === '鸡胸肉');
    const cabbage = TEST_FOODS.find(f => f.name === '清炒白菜');
    
    const result = core.calculateTotalNutrition([
        { food: rice, volume: 200 },
        { food: chicken, volume: 150 },
        { food: cabbage, volume: 100 }
    ]);
    
    const expectedCalories = (130 * 2) + (165 * 1.5) + 40;
    assert.strictEqual(result.total.calories, Math.round(expectedCalories), 
        `总热量应该约为${Math.round(expectedCalories)}kcal`);
    
    console.log(`    总热量: ${result.total.calories}kcal`);
    console.log(`    蛋白质: ${result.total.protein}g`);
    console.log(`    碳水: ${result.total.carbs}g`);
    console.log(`    脂肪: ${result.total.fat}g`);
});

runTest('详细营养信息包含生熟换算', () => {
    const rice = TEST_FOODS.find(f => f.name === '白米饭');
    const result = core.calculateNutrition(rice, 230);
    
    assert.strictEqual(result.cookingConversion.hasConversion, true, '应该包含生熟换算信息');
    assert.strictEqual(result.cookingConversion.rawEquivalent, 100, '230g熟饭折合100g生米');
});

console.log('\n💾 测试 7: 内存泄漏检测 (Bug#4修复验证)');
console.log('-'.repeat(40));

runTest('正常内存增长不被判定为泄漏', () => {
    const before = 100;
    const after = 120;
    const result = core.detectMemoryLeak(before, after, 1.5);
    
    assert.strictEqual(result.isLeaking, false, '增长20%不应该被判定为泄漏');
    assert.strictEqual(result.growth, 1.2, '增长倍数应该是1.2');
});

runTest('大幅内存增长被正确检测为泄漏', () => {
    const before = 100;
    const after = 200;
    const result = core.detectMemoryLeak(before, after, 1.5);
    
    assert.strictEqual(result.isLeaking, true, '增长100%应该被判定为泄漏');
    assert.strictEqual(result.growth, 2.0, '增长倍数应该是2.0');
    console.log(`    ${result.message}`);
});

runTest('自定义阈值检测', () => {
    const before = 100;
    const after = 130;
    
    const result1 = core.detectMemoryLeak(before, after, 1.2);
    assert.strictEqual(result1.isLeaking, true, '阈值1.2时增长30%应为泄漏');
    
    const result2 = core.detectMemoryLeak(before, after, 1.5);
    assert.strictEqual(result2.isLeaking, false, '阈值1.5时增长30%不应为泄漏');
});

runTest('内存减少正常处理', () => {
    const before = 200;
    const after = 100;
    const result = core.detectMemoryLeak(before, after, 1.5);
    
    assert.strictEqual(result.isLeaking, false, '内存减少不应该判定为泄漏');
    assert.strictEqual(result.growth, 0.5, '增长倍数应该是0.5');
});

console.log('\n🧪 测试 8: 边界情况和异常处理');
console.log('-'.repeat(40));

runTest('空图像数据处理', () => {
    const emptyData = { data: new Uint8ClampedArray(0), width: 0, height: 0 };
    const result = core.analyzeColorWithCorrection(emptyData);
    
    assert.strictEqual(result.r, 128, '空数据R应该是默认值128');
    assert.strictEqual(result.g, 128, '空数据G应该是默认值128');
    assert.strictEqual(result.b, 128, '空数据B应该是默认值128');
});

runTest('全透明像素处理', () => {
    const imageData = core.createImageDataMock(100, 100, 100);
    for (let i = 3; i < imageData.data.length; i += 4) {
        imageData.data[i] = 0;
    }
    const result = core.analyzeColorWithCorrection(imageData);
    
    assert.strictEqual(result.r, 128, '全透明应该返回默认颜色');
});

runTest('极端低亮度RGB(10,10,10)', () => {
    const imageData = core.createImageDataMock(10, 10, 10);
    const result = core.analyzeColorWithCorrection(imageData);
    
    assert.strictEqual(result.isLowLight, true, '极低亮度应该标记为低光');
    console.log(`    校正后亮度: ${result.brightness.toFixed(1)}%`);
});

runTest('极端高亮度RGB(250,250,250)', () => {
    const imageData = core.createImageDataMock(250, 250, 250);
    const result = core.analyzeColorWithCorrection(imageData);
    
    assert.strictEqual(result.isLowLight, false, '极高亮度不应该标记为低光');
});

runTest('0体积计算', () => {
    const rice = TEST_FOODS.find(f => f.name === '白米饭');
    const result = core.calculateNutrition(rice, 0);
    
    assert.strictEqual(result.calories, 0, '0体积应该是0热量');
    assert.strictEqual(result.protein, 0, '0体积应该是0蛋白质');
});

console.log('\n' + '='.repeat(60));
console.log('📋 测试结果汇总');
console.log('='.repeat(60));
console.log(`\n  总测试数: ${testResults.total}`);
console.log(`  ✓ 通过: ${testResults.passed}`);
console.log(`  ✗ 失败: ${testResults.failed}`);
console.log(`  通过率: ${((testResults.passed / testResults.total) * 100).toFixed(1)}%`);

if (testResults.failed > 0) {
    console.log('\n❌ 失败的测试:');
    testResults.tests
        .filter(t => t.status === 'FAILED')
        .forEach(t => console.log(`  - ${t.name}`));
    process.exitCode = 1;
} else {
    console.log('\n✅ 所有测试通过!');
    process.exitCode = 0;
}

console.log('\n');

module.exports = testResults;
