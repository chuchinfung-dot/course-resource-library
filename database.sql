/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19-11.8.6-MariaDB, for debian-linux-gnu (aarch64)
--
-- Host: localhost    Database: course_library
-- ------------------------------------------------------
-- Server version	11.8.6-MariaDB-5ubuntu0.1 from Ubuntu

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*M!100616 SET @OLD_NOTE_VERBOSITY=@@NOTE_VERBOSITY, NOTE_VERBOSITY=0 */;

--
-- Table structure for table `api_tokens`
--

DROP TABLE IF EXISTS `api_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `api_tokens` (
  `token_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`token_hash`),
  KEY `ix_api_tokens_user_expiry` (`user_id`,`expires_at`),
  KEY `ix_api_tokens_expiry` (`expires_at`),
  CONSTRAINT `fk_api_tokens_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `api_tokens`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `api_tokens` WRITE;
/*!40000 ALTER TABLE `api_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `api_tokens` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `resources`
--

DROP TABLE IF EXISTS `resources`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `resources` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(200) NOT NULL,
  `subject` varchar(30) NOT NULL,
  `type` varchar(30) NOT NULL,
  `description` varchar(5000) NOT NULL DEFAULT '',
  `url` varchar(2048) NOT NULL,
  `owner_id` bigint(20) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `ix_resources_created_id` (`created_at`,`id`),
  KEY `ix_resources_subject_type` (`subject`,`type`),
  KEY `fk_resources_owner` (`owner_id`),
  CONSTRAINT `fk_resources_owner` FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `resources`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `resources` WRITE;
/*!40000 ALTER TABLE `resources` DISABLE KEYS */;
INSERT INTO `resources` VALUES
(1,'MDN：Learn Web Development','資訊科技','教學網站','Mozilla 的網頁開發學習路線，涵蓋 HTML、CSS、JavaScript 及無障礙設計，適合由基礎開始重溫。','https://developer.mozilla.org/en-US/docs/Learn_web_development',1,'2026-11-16 09:22:58','2026-11-16 09:22:58'),
(2,'PHP 官方入門文件','資訊科技','教學網站','PHP 官方手冊的入門章節，說明語法、表單處理和資料庫連接的基本概念。','https://www.php.net/manual/en/getting-started.php',1,'2026-11-16 09:22:58','2026-11-16 09:22:58'),
(3,'CS50x：Introduction to Computer Science','資訊科技','影片','Harvard 的計算機科學入門課程，包含課堂影片、問題集和程式作業，適合有興趣打好基礎的同學。','https://cs50.harvard.edu/x/',2,'2026-11-16 09:22:58','2026-11-16 09:22:58'),
(4,'SQLBolt 互動 SQL 教學','資訊科技','課程','以短課堂和即時練習介紹 SELECT、JOIN、GROUP BY 等 SQL 語法，適合溫習資料庫查詢。','https://sqlbolt.com/',2,'2026-11-16 09:22:58','2026-11-16 09:22:58'),
(5,'MIT 18.01SC Single Variable Calculus','數學','課程','MIT OpenCourseWare 的單變量微積分課程，提供課堂影片、講義和練習題。','https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/',1,'2026-11-16 09:22:58','2026-11-16 09:22:58'),
(6,'Khan Academy：Statistics and Probability','數學','影片','Khan Academy 的統計與概率單元，以短影片和練習題解釋平均數、分佈和假設檢定。','https://www.khanacademy.org/math/statistics-probability',2,'2026-11-16 09:22:58','2026-11-16 09:22:58'),
(7,'MIT 8.01SC Classical Mechanics','科學','課程','MIT OpenCourseWare 的經典力學課程，包含影片、講義和例題，適合重溫物理基礎。','https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/',1,'2026-11-16 09:22:58','2026-11-16 09:22:58'),
(8,'OpenStax Chemistry 2e','科學','筆記','OpenStax 的開放教科書，涵蓋化學基礎、計量、熱力學和有機化學入門，可免費閱讀。','https://openstax.org/details/books/chemistry-2e',2,'2026-11-16 09:22:58','2026-11-16 09:22:58'),
(9,'Cornell University：Note Taking Systems','其他','筆記','Cornell 學習中心介紹的筆記方法，包括 Cornell Notes 的版面和使用步驟，適合整理課堂內容。','https://lsc.cornell.edu/how-to-study/taking-notes/cornell-note-taking-system/',1,'2026-11-16 09:22:58','2026-11-16 09:22:58');
/*!40000 ALTER TABLE `resources` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(32) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('user','admin') NOT NULL DEFAULT 'user',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES
(1,'demo_teacher','$2y$12$8PNI0OulF0twRaiKOIYRw.MhPXOoK0MSntmJr9K3o2L.bS/r/7JcG','user','2026-11-16 09:22:58'),
(2,'demo_student','$2y$12$qsiRY89bmEqUh9kQVystF.7/ziK/R88gYYhfjB.6kUEiYRMr99ZzG','user','2026-11-16 09:22:58'),
(3,'demo_admin','$2y$12$hM0E4PdraHZ9MXXkDUQU2.i2IMluqjyT3anKY6XBvC/M/GZdBBeuK','admin','2026-11-16 09:22:58');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Dumping routines for database 'course_library'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*M!100616 SET NOTE_VERBOSITY=@OLD_NOTE_VERBOSITY */;

-- Dump completed on 2026-11-16  9:28:05
