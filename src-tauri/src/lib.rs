// 婴儿头型测量系统 - Tauri 后端

use std::path::{Path, PathBuf};

use sqlx::sqlite::{SqliteConnectOptions, SqliteConnection};
use sqlx::{ConnectOptions, Connection};
use tauri::Manager;
use tauri_plugin_sql::{Migration, MigrationKind};

/// 数据库连接串与文件名。tauri-plugin-sql 把 sqlite: 后面的相对路径放在应用配置目录
/// （app_config_dir，Windows 为 %APPDATA%\com.polos.desktop）下。
const DB_URL: &str = "sqlite:polos.db";
const DB_FILE: &str = "polos.db";
/// 升级前自动备份的目录（与数据库同级）
const BACKUP_DIR: &str = "polos_backups";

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
        Migration {
            version: 4,
            description: "head_circumference_optional",
            sql: r#"
                -- 头围测量开关（默认开启）
                ALTER TABLE hospital_config ADD COLUMN head_circumference_enabled INTEGER NOT NULL DEFAULT 1;

                -- 头围改为可空（关闭头围测量后新记录不再录入头围）。SQLite 不能直接去掉 NOT NULL，
                -- 需要重建表：建新表 → 拷贝 → 删旧表 → 改名 → 重建索引。
                -- 迁移在一个事务内执行（sqlx 对每个迁移开启事务），中途失败会整体回滚。
                CREATE TABLE measurements_v4 (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    infant_id INTEGER NOT NULL,
                    measure_date TEXT NOT NULL,
                    length REAL NOT NULL,
                    width REAL NOT NULL,
                    diagonal_a REAL NOT NULL,
                    diagonal_b REAL NOT NULL,
                    head_circumference REAL,
                    cr REAL NOT NULL,
                    diff REAL NOT NULL,
                    cvai REAL NOT NULL,
                    corrected_age_days INTEGER NOT NULL,
                    remark TEXT,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    suggestions TEXT,
                    other_head_shape TEXT,
                    examiner TEXT,
                    FOREIGN KEY (infant_id) REFERENCES infants(id)
                );

                INSERT INTO measurements_v4 (
                    id, infant_id, measure_date, length, width, diagonal_a, diagonal_b,
                    head_circumference, cr, diff, cvai, corrected_age_days, remark,
                    created_at, updated_at, suggestions, other_head_shape, examiner
                )
                SELECT
                    id, infant_id, measure_date, length, width, diagonal_a, diagonal_b,
                    head_circumference, cr, diff, cvai, corrected_age_days, remark,
                    created_at, updated_at, suggestions, other_head_shape, examiner
                FROM measurements;

                -- 保留自增计数，避免已删除记录的编号被重新使用
                DELETE FROM sqlite_sequence WHERE name = 'measurements_v4';
                INSERT INTO sqlite_sequence (name, seq)
                SELECT 'measurements_v4', seq FROM sqlite_sequence WHERE name = 'measurements';

                DROP TABLE measurements;
                ALTER TABLE measurements_v4 RENAME TO measurements;

                CREATE INDEX IF NOT EXISTS idx_measurements_infant_id ON measurements(infant_id);
                CREATE INDEX IF NOT EXISTS idx_measurements_measure_date ON measurements(measure_date);
            "#,
            kind: MigrationKind::Up,
        },
    ]
}

/// 启动时不能继续的数据库问题（均未修改数据库）
enum UpgradeBlock {
    /// 数据库由更高版本的程序创建
    NewerDatabase { found: i64, known: i64 },
    /// 读不出数据库版本（文件损坏、被占用等）
    Unreadable(String),
    /// 需要升级，但升级前备份或备份校验失败
    BackupFailed(String),
}

impl UpgradeBlock {
    fn message(&self, db_path: &Path) -> String {
        let (summary, detail) = match self {
            UpgradeBlock::NewerDatabase { found, known } => (
                "数据库由更高版本的程序创建，当前版本无法打开，未修改数据库。请使用更新版本的程序。",
                format!("数据库版本 v{found}，本程序支持到 v{known}"),
            ),
            UpgradeBlock::Unreadable(detail) => (
                "无法读取数据库，未修改数据库。请不要删除数据，把这段信息发给技术支持。",
                detail.clone(),
            ),
            UpgradeBlock::BackupFailed(detail) => (
                "升级前备份失败，未修改数据库。请检查磁盘空间和目录写入权限后重试。",
                detail.clone(),
            ),
        };
        format!(
            "{summary}\n\n数据库位置：{}\n\n错误信息：\n{detail}",
            db_path.display()
        )
    }
}

/// 已执行的最高迁移版本（sqlx 的 _sqlx_migrations 表）。
/// None：空数据库文件（还没有任何表）；Some(0)：有表但没有迁移记录。
async fn applied_version(conn: &mut SqliteConnection) -> Result<Option<i64>, sqlx::Error> {
    let has_migrations_table = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = '_sqlx_migrations'",
    )
    .fetch_one(&mut *conn)
    .await?;
    if has_migrations_table == 0 {
        let objects = sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM sqlite_master")
            .fetch_one(&mut *conn)
            .await?;
        return Ok(if objects == 0 { None } else { Some(0) });
    }
    let version = sqlx::query_scalar::<_, Option<i64>>("SELECT MAX(version) FROM _sqlx_migrations")
        .fetch_one(&mut *conn)
        .await?;
    Ok(Some(version.unwrap_or(0)))
}

/// 在 root 下新建一个不重名的目录（同一秒内重复启动时加序号）
fn create_unique_dir(root: &Path, name: &str) -> std::io::Result<PathBuf> {
    let mut attempt = 0;
    loop {
        let dir = if attempt == 0 {
            root.join(name)
        } else {
            root.join(format!("{name}-{attempt}"))
        };
        match std::fs::create_dir(&dir) {
            Ok(()) => return Ok(dir),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists && attempt < 99 => attempt += 1,
            Err(e) => return Err(e),
        }
    }
}

/// 把数据库的一致性快照写到 partial，并校验：quick_check 为 ok，且迁移版本与源库相同
async fn write_verified_snapshot(
    conn: &mut SqliteConnection,
    partial: &Path,
    from: i64,
) -> Result<(), String> {
    let target = partial
        .to_str()
        .ok_or_else(|| "备份路径包含无法识别的字符".to_string())?;
    // VACUUM INTO 生成事务一致的快照，不能在事务内执行
    sqlx::query("VACUUM main INTO ?1")
        .bind(target)
        .execute(&mut *conn)
        .await
        .map_err(|e| format!("写入备份失败: {e}"))?;
    // 落盘后再校验（需要写权限的句柄才能在 Windows 上刷新缓冲）
    std::fs::OpenOptions::new()
        .write(true)
        .open(partial)
        .and_then(|file| file.sync_all())
        .map_err(|e| format!("写入备份失败: {e}"))?;

    let mut copy = SqliteConnectOptions::new()
        .filename(partial)
        .read_only(true)
        .connect()
        .await
        .map_err(|e| format!("打开备份失败: {e}"))?;
    let checked = verify_snapshot(&mut copy, from).await;
    let _ = copy.close().await;
    checked
}

async fn verify_snapshot(copy: &mut SqliteConnection, from: i64) -> Result<(), String> {
    let check = sqlx::query_scalar::<_, String>("PRAGMA quick_check")
        .fetch_all(&mut *copy)
        .await
        .map_err(|e| format!("备份完整性检查失败: {e}"))?;
    if check.len() != 1 || check[0] != "ok" {
        return Err(format!("备份完整性检查未通过: {}", check.join("; ")));
    }
    let version = applied_version(copy)
        .await
        .map_err(|e| format!("读取备份版本失败: {e}"))?;
    if version != Some(from) {
        return Err(format!("备份版本不一致: 期望 v{from}，实际 {version:?}"));
    }
    Ok(())
}

/// 有待执行的迁移时，先把数据库备份到
/// <数据库所在目录>/polos_backups/v<原版本>-to-v<新版本>-<时间>/polos.db。
/// 返回 Ok 才允许继续启动（随后由 sql 插件执行迁移）。
async fn backup_if_upgrade_pending(
    conn: &mut SqliteConnection,
    db_path: &Path,
    latest: i64,
) -> Result<(), UpgradeBlock> {
    let from = match applied_version(conn).await {
        Ok(Some(version)) => version,
        // 空文件：等同全新安装，没有可备份的数据
        Ok(None) => return Ok(()),
        Err(e) => return Err(UpgradeBlock::Unreadable(e.to_string())),
    };
    if from > latest {
        return Err(UpgradeBlock::NewerDatabase { found: from, known: latest });
    }
    if from == latest {
        return Ok(());
    }

    let failed = |step: &str, error: String| UpgradeBlock::BackupFailed(format!("{step}: {error}"));

    let stamp = sqlx::query_scalar::<_, String>("SELECT strftime('%Y%m%d-%H%M%S', 'now', 'localtime')")
        .fetch_one(&mut *conn)
        .await
        .map_err(|e| failed("读取时间失败", e.to_string()))?;
    let root = db_path.parent().unwrap_or(Path::new(".")).join(BACKUP_DIR);
    std::fs::create_dir_all(&root).map_err(|e| failed("创建备份目录失败", e.to_string()))?;
    let folder = create_unique_dir(&root, &format!("v{from}-to-v{latest}-{stamp}"))
        .map_err(|e| failed("创建备份目录失败", e.to_string()))?;

    // 先写成 .partial，校验通过后再改名；失败时清理，不留下看似完整的备份
    let partial = folder.join(format!("{DB_FILE}.partial"));
    let result = match write_verified_snapshot(conn, &partial, from).await {
        Ok(()) => std::fs::rename(&partial, folder.join(DB_FILE)).map_err(|e| format!("备份改名失败: {e}")),
        Err(e) => Err(e),
    };
    result.map_err(|e| {
        let _ = std::fs::remove_file(&partial);
        let _ = std::fs::remove_dir(&folder);
        UpgradeBlock::BackupFailed(e)
    })
}

async fn check_database_before_migrations(db_path: &Path, latest: i64) -> Result<(), UpgradeBlock> {
    // 全新安装：没有数据库文件，不需要备份
    if !db_path.exists() {
        return Ok(());
    }
    // 按读写方式打开（不新建文件）：上次异常退出留下的日志需要写权限才能回滚
    let mut conn = SqliteConnectOptions::new()
        .filename(db_path)
        .connect()
        .await
        .map_err(|e| UpgradeBlock::Unreadable(e.to_string()))?;
    let result = backup_if_upgrade_pending(&mut conn, db_path, latest).await;
    let _ = conn.close().await;
    result
}

/// 升级前备份。必须注册在 sql 插件之前：插件按注册顺序初始化，
/// 而 sql 插件初始化时（tauri.conf.json 的 preload）就会执行迁移。
fn backup_before_upgrade<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri::plugin::Builder::<R>::new("backup-before-upgrade")
        .setup(|app, _api| {
            // 与 tauri-plugin-sql 相同的方式定位数据库：app_config_dir + 连接串中的文件名
            let db_path = app.path().app_config_dir()?.join(DB_FILE);
            let latest = get_migrations().iter().map(|m| m.version).max().unwrap_or(0);
            let checked = tauri::async_runtime::block_on(check_database_before_migrations(&db_path, latest));
            if let Err(block) = checked {
                // 不能让迁移执行：提示后直接退出
                show_startup_message(&block.message(&db_path));
                std::process::exit(1);
            }
            Ok(())
        })
        .build()
}

/// 打印当前页面。macOS 的 WKWebView 不响应网页里的 window.print()，
/// 需要由应用调用原生打印（Webview::print 打开系统打印对话框）。
#[tauri::command]
fn print_webview(webview: tauri::Webview) -> Result<(), String> {
    webview.print().map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // 启动阶段的 panic（例如窗口创建失败）同样要让用户看到
    std::panic::set_hook(Box::new(|info| {
        report_error("程序遇到错误，可能无法继续运行。", &info.to_string());
    }));

    let result = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(backup_before_upgrade())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DB_URL, get_migrations())
                .build(),
        )
        .invoke_handler(tauri::generate_handler![print_webview])
        .run(tauri::generate_context!());

    if let Err(error) = result {
        report_error("程序启动失败。", &error.to_string());
        std::process::exit(1);
    }
}

/// 启动失败（或运行中 panic）时把原因告诉用户。发布版在 Windows 上没有控制台，
/// 不提示的话用户只会看到「双击没反应」。
fn report_error(heading: &str, detail: &str) {
    let hint = if detail.contains("WebView2") || detail.to_lowercase().contains("webview") {
        "可能原因：这台电脑没有安装 Microsoft Edge WebView2 运行时。"
    } else if detail.to_lowercase().contains("migrat") || detail.to_lowercase().contains("sql") {
        "可能原因：数据库升级失败。请不要删除数据，把这段信息发给技术支持。"
    } else {
        "请把这段信息发给技术支持。"
    };
    show_startup_message(&format!("{heading}\n\n{hint}\n\n错误信息：\n{detail}"));
}

/// 弹出原生错误提示框（Windows），并写入 startup-error.log
fn show_startup_message(message: &str) {
    // 同时写到日志文件，方便事后取证
    let log_path = std::env::var_os("APPDATA")
        .map(std::path::PathBuf::from)
        .map(|dir| dir.join("com.polos.desktop").join("startup-error.log"));
    if let Some(path) = &log_path {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let _ = std::fs::write(path, message);
    }

    #[cfg(windows)]
    {
        rfd::MessageDialog::new()
            .set_level(rfd::MessageLevel::Error)
            .set_title("婴儿头型测量系统")
            .set_description(message)
            .set_buttons(rfd::MessageButtons::Ok)
            .show();
    }
    #[cfg(not(windows))]
    eprintln!("{message}");
}
