import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs";
import path from "path";

const execAsync = promisify(exec);

/**
 * Script de backup para o banco de dados MySQL
 * Gera um arquivo .sql com todos os dados e estrutura
 */
export async function runDatabaseBackup() {
  const backupDir = path.join(process.cwd(), "backups");
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir);
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `backup_loja_${timestamp}.sql`;
  const filepath = path.join(backupDir, filename);

  try {
    // Usar pg_dump para PostgreSQL (padrao Render)
    let dumpCommand = `pg_dump ${process.env.DATABASE_URL} > ${filepath}`;

    if (!process.env.DATABASE_URL) {
      console.warn("[Backup] DATABASE_URL nao encontrada, backup nao realizado.");
      return { success: false, error: "DATABASE_URL missing" };
    }
    
    await execAsync(dumpCommand);
    
    console.log(`[Backup] Sucesso: ${filename}`);
    
    // Manter apenas os últimos 10 backups para economizar espaço
    const files = fs.readdirSync(backupDir)
      .filter(f => f.endsWith(".sql"))
      .map(f => ({ name: f, time: fs.statSync(path.join(backupDir, f)).mtime.getTime() }))
      .sort((a, b) => b.time - a.time);

    if (files.length > 10) {
      files.slice(10).forEach(f => {
        fs.unlinkSync(path.join(backupDir, f.name));
        console.log(`[Backup] Removido backup antigo: ${f.name}`);
      });
    }

    return { success: true, filename };
  } catch (error) {
    console.error("[Backup] Erro ao realizar backup:", error);
    return { success: false, error };
  }
}
