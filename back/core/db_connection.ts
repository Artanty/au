import mysql from 'mysql2/promise'
import dotenv from 'dotenv';

dotenv.config();

let pool: any

function createPool() {
	if (!pool) {
		console.log('Creatig DB pool...')
		const thisPool = mysql.createPool({
			// safe api v2 emits PRJ_DB_* (legacy unprefixed fallback kept)
			database: process.env.PRJ_DB_DATABASE ?? process.env.DB_DATABASE,
			user: process.env.PRJ_DB_USERNAME ?? process.env.DB_USERNAME,
			password: process.env.PRJ_DB_PASSWORD ?? process.env.DB_PASSWORD,
			host: process.env.PRJ_DB_HOST ?? process.env.DB_HOST,
			waitForConnections: true,
			connectionLimit: 10,
			queueLimit: 0
		});
		pool = thisPool
	}
	return pool
}

export default createPool;
