import createPool from './db_connection'

async function checkDBConnection() {
  console.log('Checking DB connection...')
  // safe api v2 emits PRJ_DB_* (legacy unprefixed fallback kept)
  const db = process.env.PRJ_DB_DATABASE ?? process.env.DB_DATABASE
  console.log('database: ' + db)
  try {
    const pool = createPool()
    const [rows] = await pool.query(`SELECT COUNT(*) AS table_count FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = "${db}";`)
    console.log(`Database ${db} with ${rows[0]?.table_count} tables is successfully connected.`)
  } catch (error) {
    console.log('DB connection error: ')
    console.log(error)
  }
}

export default checkDBConnection;
