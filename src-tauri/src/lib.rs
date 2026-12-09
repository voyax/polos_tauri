// 婴儿头型测量系统 - Tauri 后端

use tauri_plugin_sql::{Migration, MigrationKind};

// 定义数据库迁移
fn get_migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "create_initial_tables",
            sql: r#"
                -- 婴儿表
                CREATE TABLE IF NOT EXISTS infants (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    gender TEXT NOT NULL CHECK(gender IN ('male', 'female')),
                    birth_date TEXT NOT NULL,
                    gestational_days INTEGER NOT NULL,
                    phone TEXT NOT NULL,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(phone, name)
                );
                
                -- 测量记录表
                CREATE TABLE IF NOT EXISTS measurements (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    infant_id INTEGER NOT NULL,
                    measure_date TEXT NOT NULL,
                    length REAL NOT NULL,
                    width REAL NOT NULL,
                    diagonal_a REAL NOT NULL,
                    diagonal_b REAL NOT NULL,
                    head_circumference REAL NOT NULL,
                    cr REAL NOT NULL,
                    diff REAL NOT NULL,
                    cvai REAL NOT NULL,
                    corrected_age_days INTEGER NOT NULL,
                    remark TEXT,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (infant_id) REFERENCES infants(id)
                );
                
                -- 医院配置表
                CREATE TABLE IF NOT EXISTS hospital_config (
                    id INTEGER PRIMARY KEY CHECK(id = 1),
                    hospital_name TEXT NOT NULL DEFAULT '',
                    logo_path TEXT,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                );
                
                -- 插入默认配置
                INSERT OR IGNORE INTO hospital_config (id, hospital_name) VALUES (1, '');
                
                -- 创建索引
                CREATE INDEX IF NOT EXISTS idx_infants_phone ON infants(phone);
                CREATE INDEX IF NOT EXISTS idx_infants_name ON infants(name);
                CREATE INDEX IF NOT EXISTS idx_measurements_infant_id ON measurements(infant_id);
                CREATE INDEX IF NOT EXISTS idx_measurements_measure_date ON measurements(measure_date);
            "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "report_standard_2022",
            sql: r#"
                -- 婴儿档案新增字段（均为可选）
                ALTER TABLE infants ADD COLUMN id_number TEXT;
                ALTER TABLE infants ADD COLUMN ethnicity TEXT;
                ALTER TABLE infants ADD COLUMN sleep_position TEXT;
                ALTER TABLE infants ADD COLUMN incubator TEXT;
                ALTER TABLE infants ADD COLUMN delivery_mode TEXT;

                -- 测量记录新增报告字段
                -- suggestions: JSON，如 {"items":["tummy_time","recheck"],"recheckMonths":1,"otherText":""}
                ALTER TABLE measurements ADD COLUMN suggestions TEXT;
                ALTER TABLE measurements ADD COLUMN other_head_shape TEXT;
                ALTER TABLE measurements ADD COLUMN examiner TEXT;

                -- 医院配置：报告标题、最近一次检测人员
                ALTER TABLE hospital_config ADD COLUMN report_title TEXT NOT NULL DEFAULT '小儿头型测量报告';
                ALTER TABLE hospital_config ADD COLUMN last_examiner TEXT;

                -- CR 改为指数百分比 (W / L × 100)，CVAI 按原始测量值重新计算（存储完整精度，显示时再取舍）
                UPDATE measurements
                SET cr = width * 100.0 / length,
                    cvai = ABS(diagonal_a - diagonal_b) * 100.0 / MAX(diagonal_a, diagonal_b)
                WHERE length > 0 AND MAX(diagonal_a, diagonal_b) > 0;

                -- 矫正天龄：仅孕周 < 37 周 (259 天) 且实际年龄 < 24 月 (730.5 天) 时矫正，否则为实际天龄
                UPDATE measurements
                SET corrected_age_days = (
                    SELECT CASE
                        WHEN i.gestational_days < 259
                             AND (julianday(measurements.measure_date) - julianday(i.birth_date)) < 730.5
                        THEN MAX(0, CAST(julianday(measurements.measure_date) - julianday(i.birth_date) AS INTEGER)
                                    - (280 - i.gestational_days))
                        ELSE MAX(0, CAST(julianday(measurements.measure_date) - julianday(i.birth_date) AS INTEGER))
                    END
                    FROM infants i
                    WHERE i.id = measurements.infant_id
                )
                WHERE EXISTS (SELECT 1 FROM infants i WHERE i.id = measurements.infant_id);
            "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "head_circumference_mm",
            sql: r#"
                -- 头围改为 mm 存储（与其他径线一致）。旧数据为 cm（< 100），换算为 mm 并保留 1 位小数
                UPDATE measurements
                SET head_circumference = ROUND(head_circumference * 10, 1)
                WHERE head_circumference < 100;
            "#,
            kind: MigrationKind::Up,
        },
    ]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
/// 打印当前页面。macOS 的 WKWebView 不响应网页里的 window.print()，
/// 需要由应用调用原生打印（Webview::print 打开系统打印对话框）。
#[tauri::command]
fn print_webview(webview: tauri::Webview) -> Result<(), String> {
    webview.print().map_err(|e| e.to_string())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:polos.db", get_migrations())
                .build(),
        )
        .invoke_handler(tauri::generate_handler![print_webview])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
