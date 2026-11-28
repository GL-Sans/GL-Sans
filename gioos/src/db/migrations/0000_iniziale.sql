CREATE TABLE `body` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`data` text NOT NULL,
	`pesoKg` real NOT NULL
);
--> statement-breakpoint
CREATE INDEX `body_data_idx` ON `body` (`data`);--> statement-breakpoint
CREATE INDEX `body_deleted_idx` ON `body` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `budgets` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`mese` text NOT NULL,
	`categoria` text NOT NULL,
	`limite` real NOT NULL
);
--> statement-breakpoint
CREATE INDEX `budgets_mese_idx` ON `budgets` (`mese`);--> statement-breakpoint
CREATE INDEX `budgets_deleted_idx` ON `budgets` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `documents` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`nome` text NOT NULL,
	`cartellaId` text,
	`mime` text NOT NULL,
	`dimensione` integer NOT NULL,
	`percorsoFile` text NOT NULL,
	`tag` text DEFAULT '[]' NOT NULL,
	`area` text
);
--> statement-breakpoint
CREATE INDEX `documents_cartella_idx` ON `documents` (`cartellaId`);--> statement-breakpoint
CREATE INDEX `documents_area_idx` ON `documents` (`area`);--> statement-breakpoint
CREATE INDEX `documents_deleted_idx` ON `documents` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `exams` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`nome` text NOT NULL,
	`ente` text DEFAULT '' NOT NULL,
	`stato` text DEFAULT 'preparazione' NOT NULL,
	`fasi` text DEFAULT '[]' NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `exams_stato_idx` ON `exams` (`stato`);--> statement-breakpoint
CREATE INDEX `exams_deleted_idx` ON `exams` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `folders` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`nome` text NOT NULL,
	`parentId` text
);
--> statement-breakpoint
CREATE INDEX `folders_parent_idx` ON `folders` (`parentId`);--> statement-breakpoint
CREATE INDEX `folders_deleted_idx` ON `folders` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `folletto_appointments` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`clienteId` text NOT NULL,
	`dataOra` text NOT NULL,
	`esito` text DEFAULT 'programmato' NOT NULL,
	`prodotto` text DEFAULT '' NOT NULL,
	`importoVendita` real,
	`provvigioneLorda` real,
	`note` text DEFAULT '' NOT NULL,
	`deviceEventId` text
);
--> statement-breakpoint
CREATE INDEX `folletto_app_cliente_idx` ON `folletto_appointments` (`clienteId`);--> statement-breakpoint
CREATE INDEX `folletto_app_data_idx` ON `folletto_appointments` (`dataOra`);--> statement-breakpoint
CREATE INDEX `folletto_app_esito_idx` ON `folletto_appointments` (`esito`);--> statement-breakpoint
CREATE INDEX `folletto_app_deleted_idx` ON `folletto_appointments` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `folletto_clients` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`nome` text NOT NULL,
	`telefono` text DEFAULT '' NOT NULL,
	`citta` text DEFAULT '' NOT NULL,
	`indirizzo` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `folletto_clients_deleted_idx` ON `folletto_clients` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`titolo` text NOT NULL,
	`area` text NOT NULL,
	`scadenza` text,
	`stato` text DEFAULT 'attivo' NOT NULL,
	`milestone` text DEFAULT '[]' NOT NULL,
	`perche` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `goals_area_idx` ON `goals` (`area`);--> statement-breakpoint
CREATE INDEX `goals_stato_idx` ON `goals` (`stato`);--> statement-breakpoint
CREATE INDEX `goals_scadenza_idx` ON `goals` (`scadenza`);--> statement-breakpoint
CREATE INDEX `goals_deleted_idx` ON `goals` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `habit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`habitId` text NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `habit_logs_habit_data_uq` ON `habit_logs` (`habitId`,`data`);--> statement-breakpoint
CREATE INDEX `habit_logs_data_idx` ON `habit_logs` (`data`);--> statement-breakpoint
CREATE INDEX `habit_logs_deleted_idx` ON `habit_logs` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `habits` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`nome` text NOT NULL,
	`area` text NOT NULL,
	`frequenza` text DEFAULT 'giornaliera' NOT NULL,
	`obiettivoSettimanale` integer,
	`orarioPromemoria` text,
	`attiva` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `habits_area_idx` ON `habits` (`area`);--> statement-breakpoint
CREATE INDEX `habits_attiva_idx` ON `habits` (`attiva`);--> statement-breakpoint
CREATE INDEX `habits_deleted_idx` ON `habits` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `hirewave_items` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`tipo` text NOT NULL,
	`titolo` text NOT NULL,
	`data` text,
	`valore` real,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `hirewave_tipo_idx` ON `hirewave_items` (`tipo`);--> statement-breakpoint
CREATE INDEX `hirewave_data_idx` ON `hirewave_items` (`data`);--> statement-breakpoint
CREATE INDEX `hirewave_deleted_idx` ON `hirewave_items` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `interactions` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`personId` text NOT NULL,
	`data` text NOT NULL,
	`tipo` text NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `interactions_person_idx` ON `interactions` (`personId`);--> statement-breakpoint
CREATE INDEX `interactions_data_idx` ON `interactions` (`data`);--> statement-breakpoint
CREATE INDEX `interactions_deleted_idx` ON `interactions` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `meals` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`data` text NOT NULL,
	`pasto` text NOT NULL,
	`descrizione` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `meals_data_idx` ON `meals` (`data`);--> statement-breakpoint
CREATE INDEX `meals_deleted_idx` ON `meals` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`titolo` text NOT NULL,
	`corpo` text DEFAULT '' NOT NULL,
	`tag` text DEFAULT '[]' NOT NULL,
	`area` text,
	`fissata` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `notes_area_idx` ON `notes` (`area`);--> statement-breakpoint
CREATE INDEX `notes_fissata_idx` ON `notes` (`fissata`);--> statement-breakpoint
CREATE INDEX `notes_deleted_idx` ON `notes` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `people` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`nome` text NOT NULL,
	`relazione` text DEFAULT 'amico' NOT NULL,
	`telefono` text,
	`compleanno` text,
	`frequenzaGiorni` integer DEFAULT 14 NOT NULL,
	`ultimoContatto` text,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `people_ultimo_idx` ON `people` (`ultimoContatto`);--> statement-breakpoint
CREATE INDEX `people_compleanno_idx` ON `people` (`compleanno`);--> statement-breakpoint
CREATE INDEX `people_deleted_idx` ON `people` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `physical_tests` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`nome` text NOT NULL,
	`data` text NOT NULL,
	`valore` real NOT NULL,
	`unita` text NOT NULL,
	`obiettivo` real,
	`miglioreAlto` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `physical_tests_nome_idx` ON `physical_tests` (`nome`);--> statement-breakpoint
CREATE INDEX `physical_tests_data_idx` ON `physical_tests` (`data`);--> statement-breakpoint
CREATE INDEX `physical_tests_deleted_idx` ON `physical_tests` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `quiz_results` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`examId` text,
	`materia` text NOT NULL,
	`data` text NOT NULL,
	`corrette` integer NOT NULL,
	`totale` integer NOT NULL,
	`durataMinuti` integer
);
--> statement-breakpoint
CREATE INDEX `quiz_results_exam_idx` ON `quiz_results` (`examId`);--> statement-breakpoint
CREATE INDEX `quiz_results_data_idx` ON `quiz_results` (`data`);--> statement-breakpoint
CREATE INDEX `quiz_results_deleted_idx` ON `quiz_results` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `savings_goals` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`nome` text NOT NULL,
	`obiettivo` real NOT NULL,
	`accumulato` real DEFAULT 0 NOT NULL,
	`scadenza` text
);
--> statement-breakpoint
CREATE INDEX `savings_goals_scadenza_idx` ON `savings_goals` (`scadenza`);--> statement-breakpoint
CREATE INDEX `savings_goals_deleted_idx` ON `savings_goals` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`chiave` text NOT NULL,
	`valore` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `settings_chiave_uq` ON `settings` (`chiave`);--> statement-breakpoint
CREATE INDEX `settings_deleted_idx` ON `settings` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `sleep` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`data` text NOT NULL,
	`ore` real NOT NULL,
	`qualita` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sleep_data_idx` ON `sleep` (`data`);--> statement-breakpoint
CREATE INDEX `sleep_deleted_idx` ON `sleep` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`examId` text,
	`materia` text NOT NULL,
	`data` text NOT NULL,
	`durataMinuti` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `study_sessions_exam_idx` ON `study_sessions` (`examId`);--> statement-breakpoint
CREATE INDEX `study_sessions_data_idx` ON `study_sessions` (`data`);--> statement-breakpoint
CREATE INDEX `study_sessions_deleted_idx` ON `study_sessions` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`titolo` text NOT NULL,
	`area` text NOT NULL,
	`scadenza` text,
	`priorita` text DEFAULT 'media' NOT NULL,
	`stato` text DEFAULT 'da_fare' NOT NULL,
	`checklist` text DEFAULT '[]' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`completatoIl` text,
	`notificaId` text,
	`goalId` text
);
--> statement-breakpoint
CREATE INDEX `tasks_area_idx` ON `tasks` (`area`);--> statement-breakpoint
CREATE INDEX `tasks_scadenza_idx` ON `tasks` (`scadenza`);--> statement-breakpoint
CREATE INDEX `tasks_stato_idx` ON `tasks` (`stato`);--> statement-breakpoint
CREATE INDEX `tasks_deleted_idx` ON `tasks` (`deletedAt`);--> statement-breakpoint
CREATE INDEX `tasks_goal_idx` ON `tasks` (`goalId`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`data` text NOT NULL,
	`tipo` text NOT NULL,
	`importo` real NOT NULL,
	`categoria` text NOT NULL,
	`conto` text NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `transactions_data_idx` ON `transactions` (`data`);--> statement-breakpoint
CREATE INDEX `transactions_categoria_idx` ON `transactions` (`categoria`);--> statement-breakpoint
CREATE INDEX `transactions_deleted_idx` ON `transactions` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `workout_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`nome` text NOT NULL,
	`tipo` text NOT NULL,
	`esercizi` text DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `workout_templates_deleted_idx` ON `workout_templates` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `workouts` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`deletedAt` text,
	`data` text NOT NULL,
	`tipo` text NOT NULL,
	`durataMinuti` integer NOT NULL,
	`esercizi` text DEFAULT '[]' NOT NULL,
	`distanzaKm` real,
	`tempoSecondi` integer,
	`sensazione` integer DEFAULT 3 NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `workouts_data_idx` ON `workouts` (`data`);--> statement-breakpoint
CREATE INDEX `workouts_tipo_idx` ON `workouts` (`tipo`);--> statement-breakpoint
CREATE INDEX `workouts_deleted_idx` ON `workouts` (`deletedAt`);