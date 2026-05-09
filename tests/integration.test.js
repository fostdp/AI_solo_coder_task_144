const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('\n' + '='.repeat(60));
console.log('📦 集成测试: 内存泄漏与资源管理');
console.log('='.repeat(60) + '\n');

const testResults = {
    passed: 0,
    failed: 0,
    tests: []
};

function runTest(name, testFn) {
    try {
        testFn();
        testResults.passed++;
        testResults.tests.push({ name, status: 'PASSED' });
        console.log(`  ✓ ${name}`);
    } catch (error) {
        testResults.failed++;
        testResults.tests.push({ name, status: 'FAILED', message: error.message });
        console.log(`  ✗ ${name}`);
        console.log(`    Error: ${error.message}`);
    }
}

console.log('\n🔬 测试 1: 模拟内存增长检测');
console.log('-'.repeat(40));

let memorySnapshots = [];

runTest('记录初始内存使用', () => {
    const usage = process.memoryUsage();
    memorySnapshots.push({
        time: Date.now(),
        heapUsed: usage.heapUsed,
        heapTotal: usage.heapTotal,
        rss: usage.rss
    });
    
    console.log(`    初始堆内存: ${(usage.heapUsed / 1024 / 1024).toFixed(2)} MB`);
    assert.ok(usage.heapUsed > 0, '堆内存应该大于0');
});

runTest('多次图像分析后内存检查', () => {
    const { createImageDataMock, analyzeColorWithCorrection } = require('../src/core');
    
    const colors = [
        [50, 120, 50],
        [230, 220, 200],
        [120, 40, 40],
        [255, 220, 80],
        [20, 50, 20],
        [90, 85, 75],
        [45, 15, 15]
    ];
    
    for (let i = 0; i < 100; i++) {
        colors.forEach(([r, g, b]) => {
            const imageData = createImageDataMock(r, g, b);
            const result = analyzeColorWithCorrection(imageData);
            assert.ok(result.hue >= 0 && result.hue <= 360, 'Hue应该在有效范围内');
        });
    }
    
    const usage = process.memoryUsage();
    memorySnapshots.push({
        time: Date.now(),
        heapUsed: usage.heapUsed,
        heapTotal: usage.heapTotal,
        rss: usage.rss
    });
    
    const growth = usage.heapUsed / memorySnapshots[0].heapUsed;
    console.log(`    分析后堆内存: ${(usage.heapUsed / 1024 / 1024).toFixed(2)} MB`);
    console.log(`    增长倍数: ${growth.toFixed(2)}x`);
    
    assert.ok(growth < 3, `内存增长应该小于3倍，实际: ${growth.toFixed(2)}x`);
});

console.log('\n💾 测试 2: 文件系统资源管理');
console.log('-'.repeat(40));

runTest('检查数据库文件存在性', () => {
    const dbPath = path.join(__dirname, '..', 'data', 'bento.db');
    const exists = fs.existsSync(dbPath);
    console.log(`    数据库文件: ${exists ? '✓ 存在' : '✗ 不存在'}`);
});

runTest('核心模块可正常加载', () => {
    const core = require('../src/core');
    assert.ok(core.rgbToHsl, '应该包含rgbToHsl函数');
    assert.ok(core.analyzeColorWithCorrection, '应该包含analyzeColorWithCorrection函数');
    assert.ok(core.mergeFoodAreas, '应该包含mergeFoodAreas函数');
    assert.ok(core.calculateCookingConversion, '应该包含calculateCookingConversion函数');
    assert.ok(core.detectMemoryLeak, '应该包含detectMemoryLeak函数');
});

console.log('\n🔧 测试 3: 核心逻辑压力测试');
console.log('-'.repeat(40));

runTest('食物匹配压力测试 (1000次匹配)', () => {
    const { matchFoodByColor, rgbToHsl } = require('../src/core');
    const { TEST_FOODS } = require('./testData');
    
    const startTime = Date.now();
    
    for (let i = 0; i < 1000; i++) {
        const r = Math.floor(Math.random() * 256);
        const g = Math.floor(Math.random() * 256);
        const b = Math.floor(Math.random() * 256);
        const hsl = rgbToHsl(r, g, b);
        const color = {
            hue: hsl.hue,
            saturation: hsl.saturation,
            brightness: hsl.lightness,
            r, g, b
        };
        const matched = matchFoodByColor(color, TEST_FOODS);
        assert.ok(matched, '应该返回匹配的食物');
    }
    
    const elapsed = Date.now() - startTime;
    console.log(`    耗时: ${elapsed}ms`);
    console.log(`    平均: ${(elapsed / 1000).toFixed(2)}ms/次`);
    
    assert.ok(elapsed < 2000, '1000次匹配应该在2秒内完成');
});

runTest('营养计算压力测试 (10000次计算)', () => {
    const { calculateNutrition } = require('../src/core');
    const { TEST_FOODS } = require('./testData');
    
    const startTime = Date.now();
    
    for (let i = 0; i < 10000; i++) {
        const food = TEST_FOODS[Math.floor(Math.random() * TEST_FOODS.length)];
        const volume = Math.floor(Math.random() * 300) + 50;
        const result = calculateNutrition(food, volume);
        assert.ok(result.calories >= 0, '热量不应该为负');
    }
    
    const elapsed = Date.now() - startTime;
    console.log(`    耗时: ${elapsed}ms`);
    console.log(`    平均: ${(elapsed / 10000).toFixed(3)}ms/次`);
    
    assert.ok(elapsed < 1000, '10000次计算应该在1秒内完成');
});

console.log('\n📊 测试 4: 数据一致性验证');
console.log('-'.repeat(40));

runTest('生熟换算表完整性检查', () => {
    const { COOKING_CONVERSION } = require('../src/core');
    const { TEST_FOODS } = require('./testData');
    
    const foodsWithConversion = Object.keys(COOKING_CONVERSION);
    console.log(`    已定义生熟换算的食物: ${foodsWithConversion.length}种`);
    console.log(`    ${foodsWithConversion.join(', ')}`);
    
    foodsWithConversion.forEach(name => {
        const conv = COOKING_CONVERSION[name];
        assert.ok(conv.rawToCooked > 0, `${name} 的生熟系数应该大于0`);
        assert.ok(conv.cookedCaloriesPer100g > 0, `${name} 的熟食热量应该大于0`);
    });
});

runTest('测试数据与换算表对应', () => {
    const { COOKING_CONVERSION } = require('../src/core');
    const { TEST_FOODS, COOKING_CONVERSION_TESTS } = require('./testData');
    
    COOKING_CONVERSION_TESTS.forEach(test => {
        if (test.food !== '未知食物') {
            const food = TEST_FOODS.find(f => f.name === test.food);
            assert.ok(food, `${test.food} 应该在测试食物列表中`);
            const conv = COOKING_CONVERSION[test.food];
            assert.ok(conv, `${test.food} 应该有生熟换算定义`);
        }
    });
});

console.log('\n' + '='.repeat(60));
console.log('📋 集成测试结果');
console.log('='.repeat(60));
console.log(`\n  总测试数: ${testResults.passed + testResults.failed}`);
console.log(`  ✓ 通过: ${testResults.passed}`);
console.log(`  ✗ 失败: ${testResults.failed}`);

if (testResults.failed > 0) {
    console.log('\n❌ 集成测试失败');
    process.exitCode = 1;
} else {
    console.log('\n✅ 所有集成测试通过!');
    process.exitCode = 0;
}

console.log('\n');
