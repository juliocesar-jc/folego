// Mostra o SQL das tabelas de login, para comparar com worker/migrations quando a biblioteca mudar.
import { DatabaseSync } from 'node:sqlite'
import { getMigrations } from 'better-auth/db/migration'

const { compileMigrations } = await getMigrations({ database: new DatabaseSync(':memory:') })
console.log(await compileMigrations())
