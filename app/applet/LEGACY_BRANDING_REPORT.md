# Legacy Branding & Compatibility Report

## Overview
To prevent breaking existing student progress, authentication tokens, and previously issued certificates, specific internal technical identifiers have been intentionally preserved while all user-facing nomenclature has been fully migrated to **Learnbit**.

### Preserved Compatibility Identifiers
1. **Local Storage Keys**: `learnml_theme`, `learnml_learning_progress`, `learnml_quiz_results`, `learnml_playground_draft`, `learnml_guided_journey_v1`, `learnml_walkthroughs_v1`, `learnml_sms_save_optin`, `learnml_recent_movies`, `learnml_train_fruit_dataset_v1`, `learnml_student_name`, `learnml_academy_progress_v2`, `learnml_onboarding_v1`, `learnml_bookmarks_v1`, `learnml_notes_v1`, `learnml_revision_v1`, `learnml_visualise_v1`, `learnml_studio_active_project_v1`, `learnml_profile_meta_v1`, `learnml_pref_language`, `learnml_pref_goal`, `learnml_reduced_motion`, `learnml_text_size`, `learnml_ask_conversations_v1`, `learnml_ask_preferences_v1`.
2. **IndexedDB & File Stores**: `learnml_studio_idb_v1`, `learnml_coding_idb_v1`, `learnml_history_db`, `.learnml-cert-store.json`, `.learnml-quota.json`.
3. **Firebase Configuration**: Project ID `quadratic-expanse-z3zd3`, Firestore database `ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`.
4. **Historical Credentials**: All previously issued certificates prefixed with `LML-` remain fully verifiable and untouched in the certification registry.
