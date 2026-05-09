const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const dbDir = path.join(__dirname, 'data');
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir);
}

let db;
const dbPath = path.join(dbDir, 'bento.db');

async function initDatabase() {
    const SQL = await initSqlJs();
    
    if (fs.existsSync(dbPath)) {
        const fileBuffer = fs.readFileSync(dbPath);
        db = new SQL.Database(fileBuffer);
        console.log('SQLite数据库加载成功');
        migrateDatabase();
    } else {
        db = new SQL.Database();
        console.log('创建新的SQLite数据库');
        createTables();
        seedFoodData();
        seedAllergens();
        seedDefaultGoals();
        seedBarcodeData();
        saveDatabase();
    }
}

function saveDatabase() {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
}

function tableExists(tableName) {
    const stmt = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?");
    stmt.bind([tableName]);
    const exists = stmt.step();
    stmt.free();
    return exists;
}

function migrateDatabase() {
    if (!tableExists('weight_records')) {
        console.log('创建体重记录表...');
        db.run(`CREATE TABLE IF NOT EXISTS weight_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            weight REAL NOT NULL,
            note TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
    }
    
    if (!tableExists('allergens')) {
        console.log('创建过敏原表...');
        db.run(`CREATE TABLE IF NOT EXISTS allergens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        seedAllergens();
    }
    
    if (!tableExists('user_allergens')) {
        console.log('创建用户过敏原关联表...');
        db.run(`CREATE TABLE IF NOT EXISTS user_allergens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            allergen_id INTEGER NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
    }
    
    if (!tableExists('diet_goals')) {
        console.log('创建饮食目标表...');
        db.run(`CREATE TABLE IF NOT EXISTS diet_goals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            goal_type TEXT NOT NULL,
            calories INTEGER NOT NULL,
            protein REAL NOT NULL,
            carbs REAL NOT NULL,
            fat REAL NOT NULL,
            target_weight REAL,
            start_date TEXT NOT NULL,
            end_date TEXT,
            is_active INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        seedDefaultGoals();
    }
    
    if (!tableExists('barcode_foods')) {
        console.log('创建条形码食物表...');
        db.run(`CREATE TABLE IF NOT EXISTS barcode_foods (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            barcode TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            brand TEXT,
            calories INTEGER NOT NULL,
            protein REAL NOT NULL,
            carbs REAL NOT NULL,
            fat REAL NOT NULL,
            serving_size REAL DEFAULT 100,
            serving_unit TEXT DEFAULT 'g',
            allergens TEXT,
            category TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        seedBarcodeData();
    }
    
    const foodStmt = db.prepare("PRAGMA table_info(foods)");
    let hasAllergensColumn = false;
    while (foodStmt.step()) {
        const col = foodStmt.getAsObject();
        if (col.name === 'allergens') hasAllergensColumn = true;
    }
    foodStmt.free();
    
    if (!hasAllergensColumn) {
        console.log('为foods表添加allergens列...');
        db.run('ALTER TABLE foods ADD COLUMN allergens TEXT');
    }
    
    saveDatabase();
}

function createTables() {
    db.run(`CREATE TABLE IF NOT EXISTS foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        calories INTEGER NOT NULL,
        protein REAL NOT NULL,
        carbs REAL NOT NULL,
        fat REAL NOT NULL,
        color_hue_range TEXT,
        density REAL DEFAULT 1.0,
        allergens TEXT
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS food_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        food_name TEXT NOT NULL,
        category TEXT NOT NULL,
        calories REAL NOT NULL,
        protein REAL NOT NULL,
        carbs REAL NOT NULL,
        fat REAL NOT NULL,
        volume REAL NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS weight_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        weight REAL NOT NULL,
        note TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS allergens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS user_allergens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        allergen_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS diet_goals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        goal_type TEXT NOT NULL,
        calories INTEGER NOT NULL,
        protein REAL NOT NULL,
        carbs REAL NOT NULL,
        fat REAL NOT NULL,
        target_weight REAL,
        start_date TEXT NOT NULL,
        end_date TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS barcode_foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        barcode TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        brand TEXT,
        calories INTEGER NOT NULL,
        protein REAL NOT NULL,
        carbs REAL NOT NULL,
        fat REAL NOT NULL,
        serving_size REAL DEFAULT 100,
        serving_unit TEXT DEFAULT 'g',
        allergens TEXT,
        category TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
}

function seedFoodData() {
    const foods = [
        { name: '白米饭', category: '主食', calories: 130, protein: 2.6, carbs: 28.0, fat: 0.3, color_hue_range: '40-60', density: 0.8, allergens: '' },
        { name: '糙米饭', category: '主食', calories: 112, protein: 3.0, carbs: 23.0, fat: 0.9, color_hue_range: '35-50', density: 0.8, allergens: '' },
        { name: '馒头', category: '主食', calories: 223, protein: 7.0, carbs: 45.0, fat: 1.1, color_hue_range: '40-60', density: 0.6, allergens: '小麦, 麸质' },
        { name: '面条', category: '主食', calories: 110, protein: 3.5, carbs: 22.0, fat: 0.5, color_hue_range: '45-65', density: 0.7, allergens: '小麦, 麸质' },
        { name: '土豆', category: '主食', calories: 77, protein: 2.0, carbs: 17.0, fat: 0.1, color_hue_range: '35-55', density: 0.9, allergens: '' },
        { name: '鸡胸肉', category: '肉类', calories: 165, protein: 31.0, carbs: 0.0, fat: 3.6, color_hue_range: '15-40', density: 1.0, allergens: '' },
        { name: '牛肉', category: '肉类', calories: 250, protein: 26.0, carbs: 0.0, fat: 15.0, color_hue_range: '0-25', density: 1.0, allergens: '' },
        { name: '猪肉', category: '肉类', calories: 395, protein: 13.2, carbs: 2.4, fat: 37.0, color_hue_range: '10-35', density: 1.0, allergens: '' },
        { name: '鱼肉', category: '肉类', calories: 113, protein: 20.5, carbs: 0.0, fat: 2.6, color_hue_range: '30-50', density: 1.0, allergens: '鱼类' },
        { name: '虾仁', category: '肉类', calories: 99, protein: 20.9, carbs: 0.2, fat: 1.7, color_hue_range: '0-20', density: 1.0, allergens: '甲壳类' },
        { name: '番茄炒蛋', category: '蔬菜', calories: 85, protein: 4.0, carbs: 5.0, fat: 6.0, color_hue_range: '0-50', density: 0.9, allergens: '蛋类' },
        { name: '清炒白菜', category: '蔬菜', calories: 40, protein: 1.5, carbs: 3.0, fat: 2.8, color_hue_range: '90-140', density: 0.7, allergens: '' },
        { name: '西兰花', category: '蔬菜', calories: 34, protein: 2.8, carbs: 6.6, fat: 0.4, color_hue_range: '90-150', density: 0.8, allergens: '' },
        { name: '胡萝卜', category: '蔬菜', calories: 41, protein: 0.9, carbs: 9.6, fat: 0.2, color_hue_range: '15-45', density: 0.9, allergens: '' },
        { name: '黄瓜', category: '蔬菜', calories: 16, protein: 0.8, carbs: 3.6, fat: 0.1, color_hue_range: '80-130', density: 0.95, allergens: '' },
        { name: '鸡蛋', category: '蛋类', calories: 144, protein: 13.0, carbs: 1.1, fat: 9.5, color_hue_range: '30-60', density: 1.0, allergens: '蛋类' },
        { name: '煎蛋', category: '蛋类', calories: 196, protein: 13.0, carbs: 1.1, fat: 14.8, color_hue_range: '35-70', density: 1.0, allergens: '蛋类' },
        { name: '豆腐', category: '豆制品', calories: 81, protein: 8.1, carbs: 3.8, fat: 3.7, color_hue_range: '70-100', density: 1.0, allergens: '大豆' },
        { name: '牛奶', category: '饮品', calories: 54, protein: 3.0, carbs: 5.0, fat: 3.2, color_hue_range: '40-70', density: 1.0, allergens: '乳制品, 乳糖' },
        { name: '苹果', category: '水果', calories: 52, protein: 0.3, carbs: 14.0, fat: 0.2, color_hue_range: '0-30', density: 0.9, allergens: '' },
        { name: '香蕉', category: '水果', calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, color_hue_range: '40-70', density: 0.95, allergens: '' },
        { name: '橙子', category: '水果', calories: 47, protein: 0.9, carbs: 11.8, fat: 0.1, color_hue_range: '15-50', density: 0.9, allergens: '' },
    ];

    const stmt = db.prepare('INSERT INTO foods (name, category, calories, protein, carbs, fat, color_hue_range, density, allergens) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    foods.forEach(food => {
        stmt.bind([food.name, food.category, food.calories, food.protein, food.carbs, food.fat, food.color_hue_range, food.density, food.allergens]);
        stmt.step();
        stmt.reset();
    });
    stmt.free();
    console.log('营养数据库初始化完成');
}

function seedAllergens() {
    const allergens = [
        { name: '乳制品', description: '牛奶、奶酪、黄油等' },
        { name: '蛋类', description: '鸡蛋、鸭蛋、鹌鹑蛋等' },
        { name: '鱼类', description: '各种鱼类及鱼制品' },
        { name: '甲壳类', description: '虾、蟹、龙虾等' },
        { name: '花生', description: '花生及花生制品' },
        { name: '大豆', description: '豆腐、豆浆、酱油等' },
        { name: '小麦', description: '面包、面条、饼干等' },
        { name: '麸质', description: '存在于小麦、大麦、黑麦中' },
        { name: '坚果', description: '杏仁、核桃、腰果等' },
        { name: '芝麻', description: '芝麻及芝麻油' },
        { name: '乳糖', description: '乳糖不耐受' },
        { name: '海鲜', description: '所有海鲜类产品' }
    ];
    
    const stmt = db.prepare('INSERT INTO allergens (name, description) VALUES (?, ?)');
    allergens.forEach(a => {
        stmt.bind([a.name, a.description]);
        stmt.step();
        stmt.reset();
    });
    stmt.free();
    console.log('过敏原数据初始化完成');
}

function seedDefaultGoals() {
    const today = new Date().toISOString().split('T')[0];
    const goals = [
        { goal_type: '减脂', calories: 1500, protein: 100, carbs: 150, fat: 50, target_weight: 60 },
        { goal_type: '增肌', calories: 2500, protein: 150, carbs: 250, fat: 80, target_weight: 75 },
        { goal_type: '维持', calories: 2000, protein: 80, carbs: 200, fat: 65, target_weight: null }
    ];
    
    const stmt = db.prepare('INSERT INTO diet_goals (goal_type, calories, protein, carbs, fat, target_weight, start_date, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    goals.forEach(g => {
        stmt.bind([g.goal_type, g.calories, g.protein, g.carbs, g.fat, g.target_weight, today, g.goal_type === '维持' ? 1 : 0]);
        stmt.step();
        stmt.reset();
    });
    stmt.free();
    console.log('默认饮食目标初始化完成');
}

function seedBarcodeData() {
    const barcodeFoods = [
        { barcode: '6901234567890', name: '康师傅红烧牛肉面', brand: '康师傅', calories: 450, protein: 8, carbs: 65, fat: 18, serving_size: 100, allergens: '小麦, 大豆', category: '方便食品' },
        { barcode: '6901234567891', name: '统一老坛酸菜牛肉面', brand: '统一', calories: 430, protein: 7, carbs: 62, fat: 17, serving_size: 100, allergens: '小麦, 大豆', category: '方便食品' },
        { barcode: '6901234567892', name: '农夫山泉矿泉水', brand: '农夫山泉', calories: 0, protein: 0, carbs: 0, fat: 0, serving_size: 500, serving_unit: 'ml', allergens: '', category: '饮品' },
        { barcode: '6901234567893', name: '可口可乐', brand: '可口可乐', calories: 43, protein: 0, carbs: 10.6, fat: 0, serving_size: 100, allergens: '', category: '饮品' },
        { barcode: '6901234567894', name: '伊利纯牛奶', brand: '伊利', calories: 54, protein: 3, carbs: 5, fat: 3.2, serving_size: 100, serving_unit: 'ml', allergens: '乳制品, 乳糖', category: '乳制品' },
        { barcode: '6901234567895', name: '奥利奥原味夹心饼干', brand: '亿滋', calories: 480, protein: 4.5, carbs: 71, fat: 20, serving_size: 100, allergens: '小麦, 大豆, 乳制品', category: '零食' },
        { barcode: '6901234567896', name: '乐事原味薯片', brand: '百事', calories: 540, protein: 5, carbs: 52, fat: 34, serving_size: 100, allergens: '马铃薯', category: '零食' },
        { barcode: '6901234567897', name: '德芙丝滑牛奶巧克力', brand: '玛氏', calories: 540, protein: 6, carbs: 55, fat: 32, serving_size: 100, allergens: '乳制品, 大豆, 小麦', category: '零食' },
        { barcode: '6901234567898', name: '海天金标生抽', brand: '海天', calories: 60, protein: 10, carbs: 8, fat: 0, serving_size: 100, serving_unit: 'ml', allergens: '大豆, 小麦', category: '调味品' },
        { barcode: '6901234567899', name: '金龙鱼调和油', brand: '益海嘉里', calories: 900, protein: 0, carbs: 0, fat: 100, serving_size: 100, serving_unit: 'ml', allergens: '大豆', category: '调味品' },
        { barcode: '6902345678900', name: '旺旺仙贝', brand: '旺旺', calories: 480, protein: 5, carbs: 60, fat: 22, serving_size: 100, allergens: '大米, 大豆', category: '零食' },
        { barcode: '6902345678901', name: '徐福记沙琪玛', brand: '徐福记', calories: 450, protein: 6, carbs: 65, fat: 18, serving_size: 100, allergens: '小麦, 鸡蛋, 乳制品', category: '零食' },
        { barcode: '6902345678902', name: '娃哈哈AD钙奶', brand: '娃哈哈', calories: 42, protein: 1, carbs: 7, fat: 1, serving_size: 100, serving_unit: 'ml', allergens: '乳制品', category: '饮品' },
        { barcode: '6902345678903', name: '红牛维生素功能饮料', brand: '红牛', calories: 56, protein: 0, carbs: 14, fat: 0, serving_size: 100, serving_unit: 'ml', allergens: '', category: '饮品' },
        { barcode: '6902345678904', name: '良品铺子猪肉脯', brand: '良品铺子', calories: 280, protein: 35, carbs: 25, fat: 8, serving_size: 100, allergens: '猪肉', category: '零食' },
        { barcode: '6902345678905', name: '三只松鼠碧根果', brand: '三只松鼠', calories: 690, protein: 9, carbs: 15, fat: 72, serving_size: 100, allergens: '坚果', category: '零食' },
        { barcode: '6902345678906', name: '海底捞牛油火锅底料', brand: '海底捞', calories: 500, protein: 5, carbs: 15, fat: 45, serving_size: 100, allergens: '大豆, 小麦', category: '调味品' },
        { barcode: '6902345678907', name: '老干妈风味豆豉', brand: '陶华碧', calories: 500, protein: 10, carbs: 15, fat: 45, serving_size: 100, allergens: '大豆', category: '调味品' },
        { barcode: '6902345678908', name: '思念猪肉水饺', brand: '思念', calories: 230, protein: 8, carbs: 30, fat: 8, serving_size: 100, allergens: '小麦, 猪肉, 大豆', category: '冷冻食品' },
        { barcode: '6902345678909', name: '湾仔码头玉米猪肉水饺', brand: '湾仔码头', calories: 220, protein: 7, carbs: 32, fat: 7, serving_size: 100, allergens: '小麦, 猪肉, 玉米, 大豆', category: '冷冻食品' }
    ];
    
    const stmt = db.prepare('INSERT INTO barcode_foods (barcode, name, brand, calories, protein, carbs, fat, serving_size, serving_unit, allergens, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    barcodeFoods.forEach(food => {
        stmt.bind([food.barcode, food.name, food.brand || '', food.calories, food.protein, food.carbs, food.fat, food.serving_size, food.serving_unit || 'g', food.allergens || '', food.category || '']);
        try {
            stmt.step();
        } catch(e) {}
        stmt.reset();
    });
    stmt.free();
    console.log('条形码食物数据初始化完成');
}

app.get('/api/foods', (req, res) => {
    const { category } = req.query;
    if (category) {
        const stmt = db.prepare('SELECT * FROM foods WHERE category = ?');
        stmt.bind([category]);
        const rows = [];
        while (stmt.step()) rows.push(stmt.getAsObject());
        stmt.free();
        res.json(rows);
    } else {
        const stmt = db.prepare('SELECT * FROM foods');
        const rows = [];
        while (stmt.step()) rows.push(stmt.getAsObject());
        stmt.free();
        res.json(rows);
    }
});

app.get('/api/foods/categories', (req, res) => {
    const stmt = db.prepare('SELECT DISTINCT category FROM foods');
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows.map(row => row.category));
});

app.post('/api/calculate', (req, res) => {
    const { foods, imageAnalyzedAreas } = req.body;
    
    if (!foods && !imageAnalyzedAreas) {
        return res.status(400).json({ error: '请提供食物数据' });
    }

    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;
    const details = [];
    const allAllergens = new Set();

    if (imageAnalyzedAreas && imageAnalyzedAreas.length > 0) {
        imageAnalyzedAreas.forEach(area => {
            const food = area.food;
            const volume = area.volume || 100;
            const calories = (food.calories * volume) / 100;
            const protein = (food.protein * volume) / 100;
            const carbs = (food.carbs * volume) / 100;
            const fat = (food.fat * volume) / 100;

            totalCalories += calories;
            totalProtein += protein;
            totalCarbs += carbs;
            totalFat += fat;

            details.push({
                name: food.name,
                category: food.category,
                volume: Math.round(volume),
                calories: Math.round(calories),
                protein: protein.toFixed(1),
                carbs: carbs.toFixed(1),
                fat: fat.toFixed(1),
                allergens: food.allergens || ''
            });

            if (food.allergens) {
                food.allergens.split(',').map(a => a.trim()).filter(a => a).forEach(a => allAllergens.add(a));
            }
        });
    }

    if (foods && foods.length > 0) {
        foods.forEach(item => {
            const calories = (item.calories * item.volume) / 100;
            const protein = (item.protein * item.volume) / 100;
            const carbs = (item.carbs * item.volume) / 100;
            const fat = (item.fat * item.volume) / 100;

            totalCalories += calories;
            totalProtein += protein;
            totalCarbs += carbs;
            totalFat += fat;

            details.push({
                name: item.name,
                category: item.category,
                volume: Math.round(item.volume),
                calories: Math.round(calories),
                protein: protein.toFixed(1),
                carbs: carbs.toFixed(1),
                fat: fat.toFixed(1),
                allergens: item.allergens || ''
            });

            if (item.allergens) {
                item.allergens.split(',').map(a => a.trim()).filter(a => a).forEach(a => allAllergens.add(a));
            }
        });
    }

    res.json({
        total: {
            calories: Math.round(totalCalories),
            protein: totalProtein.toFixed(1),
            carbs: totalCarbs.toFixed(1),
            fat: totalFat.toFixed(1)
        },
        details,
        allergens: Array.from(allAllergens)
    });
});

app.post('/api/logs', (req, res) => {
    const { foods, imageAnalyzedAreas, date } = req.body;
    const logDate = date || new Date().toISOString().split('T')[0];
    
    const stmt = db.prepare('INSERT INTO food_logs (date, food_name, category, calories, protein, carbs, fat, volume) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');

    if (imageAnalyzedAreas) {
        imageAnalyzedAreas.forEach(area => {
            const food = area.food;
            const volume = area.volume || 100;
            stmt.bind([
                logDate,
                food.name,
                food.category,
                Math.round((food.calories * volume) / 100),
                (food.protein * volume) / 100,
                (food.carbs * volume) / 100,
                (food.fat * volume) / 100,
                volume
            ]);
            stmt.step();
            stmt.reset();
        });
    }

    if (foods) {
        foods.forEach(item => {
            stmt.bind([
                logDate,
                item.name,
                item.category,
                Math.round((item.calories * item.volume) / 100),
                (item.protein * item.volume) / 100,
                (item.carbs * item.volume) / 100,
                (item.fat * item.volume) / 100,
                item.volume
            ]);
            stmt.step();
            stmt.reset();
        });
    }

    stmt.free();
    saveDatabase();
    res.json({ success: true, message: '饮食记录已保存' });
});

app.get('/api/logs', (req, res) => {
    const { date } = req.query;
    let query = 'SELECT * FROM food_logs';
    const params = [];
    
    if (date) {
        query += ' WHERE date = ?';
        params.push(date);
    }
    query += ' ORDER BY created_at DESC';
    
    const stmt = db.prepare(query);
    if (params.length > 0) stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows);
});

app.get('/api/logs/summary', (req, res) => {
    const { date } = req.query;
    const logDate = date || new Date().toISOString().split('T')[0];
    
    const stmt = db.prepare('SELECT SUM(calories) as total_calories, SUM(protein) as total_protein, SUM(carbs) as total_carbs, SUM(fat) as total_fat FROM food_logs WHERE date = ?');
    stmt.bind([logDate]);
    let row = null;
    if (stmt.step()) {
        row = stmt.getAsObject();
    }
    stmt.free();
    
    res.json({
        date: logDate,
        total: {
            calories: Math.round((row && row.total_calories) || 0),
            protein: ((row && row.total_protein) || 0).toFixed(1),
            carbs: ((row && row.total_carbs) || 0).toFixed(1),
            fat: ((row && row.total_fat) || 0).toFixed(1)
        }
    });
});

app.delete('/api/logs/:id', (req, res) => {
    const stmt = db.prepare('DELETE FROM food_logs WHERE id = ?');
    stmt.bind([req.params.id]);
    stmt.step();
    stmt.free();
    saveDatabase();
    res.json({ success: true, message: '记录已删除' });
});

app.post('/api/weight', (req, res) => {
    const { date, weight, note } = req.body;
    const recordDate = date || new Date().toISOString().split('T')[0];
    
    const checkStmt = db.prepare('SELECT id FROM weight_records WHERE date = ?');
    checkStmt.bind([recordDate]);
    if (checkStmt.step()) {
        const existing = checkStmt.getAsObject();
        checkStmt.free();
        const updateStmt = db.prepare('UPDATE weight_records SET weight = ?, note = ? WHERE id = ?');
        updateStmt.bind([weight, note || '', existing.id]);
        updateStmt.step();
        updateStmt.free();
        saveDatabase();
        res.json({ success: true, message: '体重记录已更新', id: existing.id });
    } else {
        checkStmt.free();
        const stmt = db.prepare('INSERT INTO weight_records (date, weight, note) VALUES (?, ?, ?)');
        stmt.bind([recordDate, weight, note || '']);
        stmt.step();
        stmt.free();
        saveDatabase();
        res.json({ success: true, message: '体重记录已保存' });
    }
});

app.get('/api/weight', (req, res) => {
    const { startDate, endDate, limit } = req.query;
    let query = 'SELECT * FROM weight_records';
    const params = [];
    const conditions = [];
    
    if (startDate) {
        conditions.push('date >= ?');
        params.push(startDate);
    }
    if (endDate) {
        conditions.push('date <= ?');
        params.push(endDate);
    }
    
    if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY date DESC';
    
    if (limit) {
        query += ' LIMIT ' + parseInt(limit);
    }
    
    const stmt = db.prepare(query);
    if (params.length > 0) stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows);
});

app.delete('/api/weight/:id', (req, res) => {
    const stmt = db.prepare('DELETE FROM weight_records WHERE id = ?');
    stmt.bind([req.params.id]);
    stmt.step();
    stmt.free();
    saveDatabase();
    res.json({ success: true, message: '体重记录已删除' });
});

app.get('/api/weight/trend', (req, res) => {
    const { days = 30 } = req.query;
    const today = new Date();
    const startDate = new Date(today.getTime() - parseInt(days) * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    const weightStmt = db.prepare('SELECT date, weight FROM weight_records WHERE date >= ? ORDER BY date ASC');
    weightStmt.bind([startDate]);
    const weights = [];
    while (weightStmt.step()) weights.push(weightStmt.getAsObject());
    weightStmt.free();
    
    const calorieStmt = db.prepare('SELECT date, SUM(calories) as total_calories FROM food_logs WHERE date >= ? GROUP BY date ORDER BY date ASC');
    calorieStmt.bind([startDate]);
    const calories = [];
    while (calorieStmt.step()) calories.push(calorieStmt.getAsObject());
    calorieStmt.free();
    
    const calorieMap = {};
    calories.forEach(c => calorieMap[c.date] = c.total_calories);
    
    const trendData = weights.map(w => ({
        date: w.date,
        weight: w.weight,
        calories: Math.round(calorieMap[w.date] || 0)
    }));
    
    let weightChange = 0;
    let calorieAvg = 0;
    if (weights.length >= 2) {
        weightChange = weights[weights.length - 1].weight - weights[0].weight;
        const totalCal = calories.reduce((sum, c) => sum + (c.total_calories || 0), 0);
        calorieAvg = calories.length > 0 ? totalCal / calories.length : 0;
    }
    
    res.json({
        period: days,
        startDate: startDate,
        endDate: today.toISOString().split('T')[0],
        data: trendData,
        stats: {
            recordCount: weights.length,
            firstWeight: weights.length > 0 ? weights[0].weight : null,
            lastWeight: weights.length > 0 ? weights[weights.length - 1].weight : null,
            weightChange: weightChange.toFixed(1),
            averageDailyCalories: Math.round(calorieAvg)
        }
    });
});

app.get('/api/allergens', (req, res) => {
    const stmt = db.prepare('SELECT * FROM allergens ORDER BY name');
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows);
});

app.get('/api/user-allergens', (req, res) => {
    const stmt = db.prepare(`
        SELECT a.* FROM allergens a 
        INNER JOIN user_allergens ua ON a.id = ua.allergen_id
        ORDER BY a.name
    `);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows);
});

app.post('/api/user-allergens', (req, res) => {
    const { allergenIds } = req.body;
    
    db.run('DELETE FROM user_allergens');
    
    if (allergenIds && allergenIds.length > 0) {
        const stmt = db.prepare('INSERT INTO user_allergens (allergen_id) VALUES (?)');
        allergenIds.forEach(id => {
            stmt.bind([id]);
            stmt.step();
            stmt.reset();
        });
        stmt.free();
    }
    
    saveDatabase();
    res.json({ success: true, message: '过敏原已更新' });
});

app.post('/api/check-allergens', (req, res) => {
    const { foods, imageAnalyzedAreas } = req.body;
    
    const userStmt = db.prepare('SELECT name FROM allergens a INNER JOIN user_allergens ua ON a.id = ua.allergen_id');
    const userAllergens = [];
    while (userStmt.step()) userAllergens.push(userStmt.getAsObject().name);
    userStmt.free();
    
    if (userAllergens.length === 0) {
        return res.json({ safe: true, warnings: [] });
    }
    
    const warnings = [];
    const foodAllergens = new Set();
    
    const processFood = (food, volume) => {
        if (food.allergens) {
            const allergens = food.allergens.split(',').map(a => a.trim()).filter(a => a);
            allergens.forEach(a => foodAllergens.add(a));
            
            const matched = allergens.filter(a => userAllergens.includes(a));
            if (matched.length > 0) {
                warnings.push({
                    food: food.name,
                    volume: volume,
                    allergens: matched,
                    severity: matched.length > 1 ? 'high' : 'medium'
                });
            }
        }
    };
    
    if (imageAnalyzedAreas) {
        imageAnalyzedAreas.forEach(area => processFood(area.food, area.volume));
    }
    
    if (foods) {
        foods.forEach(item => processFood(item, item.volume));
    }
    
    res.json({
        safe: warnings.length === 0,
        userAllergens: userAllergens,
        foodAllergens: Array.from(foodAllergens),
        warnings: warnings
    });
});

app.get('/api/goals', (req, res) => {
    const stmt = db.prepare('SELECT * FROM diet_goals ORDER BY is_active DESC, created_at DESC');
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows);
});

app.get('/api/goals/active', (req, res) => {
    const stmt = db.prepare('SELECT * FROM diet_goals WHERE is_active = 1 LIMIT 1');
    let goal = null;
    if (stmt.step()) {
        goal = stmt.getAsObject();
    }
    stmt.free();
    
    if (goal) {
        const today = new Date().toISOString().split('T')[0];
        const summaryStmt = db.prepare('SELECT SUM(calories) as total_calories, SUM(protein) as total_protein, SUM(carbs) as total_carbs, SUM(fat) as total_fat FROM food_logs WHERE date = ?');
        summaryStmt.bind([today]);
        let summary = null;
        if (summaryStmt.step()) {
            summary = summaryStmt.getAsObject();
        }
        summaryStmt.free();
        
        const progress = {
            calories: {
                current: Math.round((summary && summary.total_calories) || 0),
                target: goal.calories,
                percentage: Math.min(100, Math.round(((summary && summary.total_calories) || 0) / goal.calories * 100))
            },
            protein: {
                current: parseFloat(((summary && summary.total_protein) || 0).toFixed(1)),
                target: goal.protein,
                percentage: Math.min(100, Math.round(((summary && summary.total_protein) || 0) / goal.protein * 100))
            },
            carbs: {
                current: parseFloat(((summary && summary.total_carbs) || 0).toFixed(1)),
                target: goal.carbs,
                percentage: Math.min(100, Math.round(((summary && summary.total_carbs) || 0) / goal.carbs * 100))
            },
            fat: {
                current: parseFloat(((summary && summary.total_fat) || 0).toFixed(1)),
                target: goal.fat,
                percentage: Math.min(100, Math.round(((summary && summary.total_fat) || 0) / goal.fat * 100))
            }
        };
        
        res.json({ goal, progress });
    } else {
        res.json({ goal: null, progress: null });
    }
});

app.post('/api/goals', (req, res) => {
    const { goal_type, calories, protein, carbs, fat, target_weight, start_date, end_date } = req.body;
    const startDate = start_date || new Date().toISOString().split('T')[0];
    
    db.run('UPDATE diet_goals SET is_active = 0');
    
    const stmt = db.prepare('INSERT INTO diet_goals (goal_type, calories, protein, carbs, fat, target_weight, start_date, end_date, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)');
    stmt.bind([goal_type, calories, protein, carbs, fat, target_weight || null, startDate, end_date || null]);
    stmt.step();
    stmt.free();
    
    saveDatabase();
    res.json({ success: true, message: '饮食目标已保存' });
});

app.put('/api/goals/:id/activate', (req, res) => {
    db.run('UPDATE diet_goals SET is_active = 0');
    const stmt = db.prepare('UPDATE diet_goals SET is_active = 1 WHERE id = ?');
    stmt.bind([req.params.id]);
    stmt.step();
    stmt.free();
    saveDatabase();
    res.json({ success: true, message: '目标已激活' });
});

app.delete('/api/goals/:id', (req, res) => {
    const stmt = db.prepare('DELETE FROM diet_goals WHERE id = ?');
    stmt.bind([req.params.id]);
    stmt.step();
    stmt.free();
    saveDatabase();
    res.json({ success: true, message: '目标已删除' });
});

app.get('/api/barcode/:barcode', (req, res) => {
    const stmt = db.prepare('SELECT * FROM barcode_foods WHERE barcode = ?');
    stmt.bind([req.params.barcode]);
    let food = null;
    if (stmt.step()) {
        food = stmt.getAsObject();
    }
    stmt.free();
    
    if (food) {
        res.json({ success: true, food: food });
    } else {
        res.json({ success: false, message: '未找到该条形码对应的食物' });
    }
});

app.post('/api/barcode', (req, res) => {
    const { barcode, name, brand, calories, protein, carbs, fat, serving_size, serving_unit, allergens, category } = req.body;
    
    const checkStmt = db.prepare('SELECT id FROM barcode_foods WHERE barcode = ?');
    checkStmt.bind([barcode]);
    if (checkStmt.step()) {
        const existing = checkStmt.getAsObject();
        checkStmt.free();
        const updateStmt = db.prepare('UPDATE barcode_foods SET name = ?, brand = ?, calories = ?, protein = ?, carbs = ?, fat = ?, serving_size = ?, serving_unit = ?, allergens = ?, category = ? WHERE id = ?');
        updateStmt.bind([name, brand || '', calories, protein, carbs, fat, serving_size || 100, serving_unit || 'g', allergens || '', category || '', existing.id]);
        updateStmt.step();
        updateStmt.free();
        saveDatabase();
        res.json({ success: true, message: '条形码食物已更新', isNew: false });
    } else {
        checkStmt.free();
        const stmt = db.prepare('INSERT INTO barcode_foods (barcode, name, brand, calories, protein, carbs, fat, serving_size, serving_unit, allergens, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        stmt.bind([barcode, name, brand || '', calories, protein, carbs, fat, serving_size || 100, serving_unit || 'g', allergens || '', category || '']);
        stmt.step();
        stmt.free();
        saveDatabase();
        res.json({ success: true, message: '条形码食物已添加', isNew: true });
    }
});

app.get('/api/barcode', (req, res) => {
    const { search, category } = req.query;
    let query = 'SELECT * FROM barcode_foods';
    const params = [];
    const conditions = [];
    
    if (search) {
        conditions.push('(name LIKE ? OR brand LIKE ? OR barcode LIKE ?)');
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
    }
    if (category) {
        conditions.push('category = ?');
        params.push(category);
    }
    
    if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY name LIMIT 50';
    
    const stmt = db.prepare(query);
    if (params.length > 0) stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    res.json(rows);
});

app.get('/api/dashboard', (req, res) => {
    const today = new Date().toISOString().split('T')[0];
    
    const summaryStmt = db.prepare('SELECT SUM(calories) as total_calories, SUM(protein) as total_protein, SUM(carbs) as total_carbs, SUM(fat) as total_fat FROM food_logs WHERE date = ?');
    summaryStmt.bind([today]);
    let summary = null;
    if (summaryStmt.step()) summary = summaryStmt.getAsObject();
    summaryStmt.free();
    
    const goalStmt = db.prepare('SELECT * FROM diet_goals WHERE is_active = 1 LIMIT 1');
    let goal = null;
    if (goalStmt.step()) goal = goalStmt.getAsObject();
    goalStmt.free();
    
    const weightStmt = db.prepare('SELECT * FROM weight_records ORDER BY date DESC LIMIT 1');
    let latestWeight = null;
    if (weightStmt.step()) latestWeight = weightStmt.getAsObject();
    weightStmt.free();
    
    const logsStmt = db.prepare('SELECT * FROM food_logs WHERE date = ? ORDER BY created_at DESC LIMIT 5');
    logsStmt.bind([today]);
    const recentLogs = [];
    while (logsStmt.step()) recentLogs.push(logsStmt.getAsObject());
    logsStmt.free();
    
    const weekAgo = new Date(new Date().getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const weeklyStmt = db.prepare('SELECT date, SUM(calories) as calories FROM food_logs WHERE date >= ? GROUP BY date ORDER BY date DESC');
    weeklyStmt.bind([weekAgo]);
    const weeklyData = [];
    while (weeklyStmt.step()) weeklyData.push(weeklyStmt.getAsObject());
    weeklyStmt.free();
    
    let calorieProgress = 0;
    if (goal && summary && summary.total_calories) {
        calorieProgress = Math.min(100, Math.round((summary.total_calories / goal.calories) * 100));
    }
    
    res.json({
        today: today,
        summary: {
            calories: Math.round((summary && summary.total_calories) || 0),
            protein: parseFloat(((summary && summary.total_protein) || 0).toFixed(1)),
            carbs: parseFloat(((summary && summary.total_carbs) || 0).toFixed(1)),
            fat: parseFloat(((summary && summary.total_fat) || 0).toFixed(1))
        },
        goal: goal,
        calorieProgress: calorieProgress,
        latestWeight: latestWeight,
        recentLogs: recentLogs,
        weeklyData: weeklyData
    });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

initDatabase().then(() => {
    app.listen(PORT, () => {
        console.log(`智能便当热量估算应用运行在 http://localhost:${PORT}`);
    });
}).catch(err => {
    console.error('数据库初始化失败:', err);
});
