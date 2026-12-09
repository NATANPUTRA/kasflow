<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use Symfony\Component\Process\Process;
use ZipArchive;

class BackupKasFlow extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'kasflow:backup {--keep=7 : Jumlah file backup terbaru yang disimpan}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Backup database dan folder storage/app/private/proofs ke arsip ZIP';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        if (! class_exists(ZipArchive::class)) {
            $this->error('Ekstensi PHP ZipArchive tidak aktif. Aktifkan ext-zip terlebih dahulu.');

            return self::FAILURE;
        }

        $backupDir = storage_path('app/private/backups');
        File::ensureDirectoryExists($backupDir);

        $timestamp = now()->format('Y-m-d_H-i-s');
        $zipPath = $backupDir . DIRECTORY_SEPARATOR . "kasflow-backup-{$timestamp}.zip";
        $tempSqlPath = $backupDir . DIRECTORY_SEPARATOR . "database-{$timestamp}.sql";

        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            $this->error("Gagal membuat file arsip: {$zipPath}");

            return self::FAILURE;
        }

        $dbBackupAdded = $this->backupDatabase($zip, $tempSqlPath);
        if (! $dbBackupAdded) {
            $zip->close();
            File::delete($zipPath);
            File::delete($tempSqlPath);

            return self::FAILURE;
        }

        $proofsCount = $this->backupProofs($zip);
        $zip->close();

        File::delete($tempSqlPath);

        $keep = max(1, (int) $this->option('keep'));
        $pruned = $this->pruneOldBackups($backupDir, $keep);

        $this->info("Backup selesai: {$zipPath}");
        $this->line("Total file bukti transaksi dicadangkan: {$proofsCount}");
        if ($pruned > 0) {
            $this->line("Backup lama dihapus: {$pruned} file");
        }

        return self::SUCCESS;
    }

    /**
     * Dump the configured database and add it to the ZIP archive.
     */
    private function backupDatabase(ZipArchive $zip, string $tempSqlPath): bool
    {
        $defaultConnection = config('database.default');
        $connection = config("database.connections.{$defaultConnection}", []);
        $driver = $connection['driver'] ?? null;

        if ($driver === 'sqlite') {
            $dbPath = $connection['database'] ?? '';
            if ($dbPath === ':memory:' || ! is_file($dbPath)) {
                $this->warn('Database SQLite tidak ditemukan di disk, melewati backup database.');

                return true;
            }

            $zip->addFile($dbPath, 'database/' . basename($dbPath));

            return true;
        }

        if (! in_array($driver, ['mysql', 'mariadb'], true)) {
            $this->error("Driver database '{$driver}' belum didukung untuk backup otomatis.");

            return false;
        }

        $mysqldumpBinary = $this->resolveMysqldumpBinary();
        $command = [
            $mysqldumpBinary,
            '--single-transaction',
            '--quick',
            '--routines',
            '--triggers',
            '--host=' . ($connection['host'] ?? '127.0.0.1'),
            '--port=' . (string) ($connection['port'] ?? '3306'),
            '--user=' . ($connection['username'] ?? 'root'),
        ];

        $password = (string) ($connection['password'] ?? '');
        if ($password !== '') {
            $command[] = '--password=' . $password;
        }

        $command[] = (string) ($connection['database'] ?? '');

        $process = new Process($command);
        $process->setTimeout(300);
        $process->run();

        if (! $process->isSuccessful()) {
            $this->error('Gagal menjalankan mysqldump: ' . trim($process->getErrorOutput()));

            return false;
        }

        File::put($tempSqlPath, $process->getOutput());
        $zip->addFile($tempSqlPath, 'database/database.sql');

        return true;
    }

    /**
     * Add all files from storage/app/private/proofs to the ZIP archive.
     */
    private function backupProofs(ZipArchive $zip): int
    {
        $proofsDir = storage_path('app/private/proofs');
        if (! is_dir($proofsDir)) {
            return 0;
        }

        $count = 0;
        $iterator = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($proofsDir, RecursiveDirectoryIterator::SKIP_DOTS)
        );

        foreach ($iterator as $file) {
            if (! $file->isFile()) {
                continue;
            }

            $fullPath = $file->getRealPath();
            $relativePath = ltrim(str_replace($proofsDir, '', $fullPath), DIRECTORY_SEPARATOR . '/');
            $zip->addFile($fullPath, 'proofs/' . str_replace('\\', '/', $relativePath));
            $count++;
        }

        return $count;
    }

    /**
     * Keep only the newest $keep backup files and delete older ones.
     */
    private function pruneOldBackups(string $backupDir, int $keep): int
    {
        $files = glob($backupDir . DIRECTORY_SEPARATOR . 'kasflow-backup-*.zip') ?: [];
        if (count($files) <= $keep) {
            return 0;
        }

        usort($files, static fn (string $a, string $b): int => filemtime($b) <=> filemtime($a));

        $toDelete = array_slice($files, $keep);
        $deleted = 0;
        foreach ($toDelete as $file) {
            if (File::delete($file)) {
                $deleted++;
            }
        }

        return $deleted;
    }

    /**
     * Resolve mysqldump binary path (supports PATH, MYSQLDUMP_PATH env, and common Windows paths).
     */
    private function resolveMysqldumpBinary(): string
    {
        $configured = env('MYSQLDUMP_PATH');
        if (is_string($configured) && $configured !== '' && is_file($configured)) {
            return $configured;
        }

        if (PHP_OS_FAMILY === 'Windows') {
            $patterns = [
                'C:\\laragon\\bin\\mysql\\*\\bin\\mysqldump.exe',
                'C:\\xampp\\mysql\\bin\\mysqldump.exe',
                'C:\\Program Files\\MySQL\\MySQL Server *\\bin\\mysqldump.exe',
                'C:\\Program Files\\MariaDB *\\bin\\mysqldump.exe',
            ];

            foreach ($patterns as $pattern) {
                $matches = glob($pattern) ?: [];
                if ($matches !== []) {
                    return $matches[0];
                }
            }
        }

        return 'mysqldump';
    }
}
