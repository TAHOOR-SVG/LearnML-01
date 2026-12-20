# LearnML — Curriculum Structure (16 Modules · 136 Lessons)

LearnML organizes Machine Learning education into **4 progressive learning phases**, spanning **16 modules**, **136 lessons** (~911 minutes / ~15.2 hours), **272 knowledge checks**, **48 module assessment questions**, **114 glossary terms**, and **22 lab deep-links**.

---

## Phase Overview

| Phase | Modules | Core Focus |
| :--- | :--- | :--- |
| **Phase 1 · Foundations & Data Thinking** | Modules 01 – 05 (`41` lessons) | AI intuition, Python thinking, vectors/probability/gradients, dataset auditing, and leakage-free preprocessing |
| **Phase 2 · Core Machine Learning & Evaluation** | Modules 06 – 09 (`35` lessons) | Supervised regression/classification, unsupervised clustering/PCA, metrics & validation curves, tuning & ensembles |
| **Phase 3 · Deep Learning, NLP & Computer Vision** | Modules 10 – 12 (`26` lessons) | Neurons, backprop, CNNs/RNNs, tokenisation, TF-IDF, word embeddings, image pixels, filters & object detection |
| **Phase 4 · Generative AI, RL, MLOps & Ethics** | Modules 13 – 16 (`34` lessons) | Transformers, attention, LLMs, RAG, MDPs/Q-learning, serving & drift monitoring, fairness, privacy & responsible deployment |

---

## Module Breakdown

| # | Module ID | Title | Level | Lessons | Est. Time | Prerequisites | Paired Lab |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **01** | `m01-intro-ai` | Introduction to Artificial Intelligence | Beginner | 8 | 48 min | None | `/experiments/digit-recognition` |
| **02** | `m02-python-ml` | Python for Machine Learning | Beginner | 8 | 56 min | `m01-intro-ai` | — |
| **03** | `m03-math-ml` | Mathematics for Machine Learning | Beginner | 9 | 64 min | `m01-intro-ai` | `/experiments/movie-recommendation` |
| **04** | `m04-understanding-data` | Understanding Data | Beginner | 8 | 48 min | `m01-intro-ai` | `/train` |
| **05** | `m05-preprocessing` | Data Preprocessing | Beginner | 8 | 52 min | `m04-understanding-data` | — |
| **06** | `m06-supervised` | Supervised Learning | Intermediate | 9 | 74 min | `m04-understanding-data`, `m05-preprocessing` | `/playground` |
| **07** | `m07-unsupervised` | Unsupervised Learning | Intermediate | 8 | 50 min | `m04-understanding-data`, `m03-math-ml` | — |
| **08** | `m08-evaluation` | Model Evaluation | Intermediate | 10 | 66 min | `m06-supervised` | `/experiments/spam-detection` |
| **09** | `m09-advanced-ml` | Advanced Machine Learning | Intermediate | 8 | 56 min | `m08-evaluation` | — |
| **10** | `m10-deep-learning` | Deep Learning | Intermediate | 10 | 74 min | `m03-math-ml`, `m06-supervised` | `/experiments/digit-recognition` |
| **11** | `m11-nlp` | Natural Language Processing | Intermediate | 8 | 56 min | `m05-preprocessing`, `m06-supervised` | `/experiments/spam-detection` |
| **12** | `m12-vision` | Computer Vision | Intermediate | 8 | 54 min | `m10-deep-learning` | `/experiments/digit-recognition` |
| **13** | `m13-genai-llm` | Generative AI & Large Language Models | Intermediate | 10 | 64 min | `m11-nlp` | `/experiments/spam-detection` |
| **14** | `m14-rl` | Reinforcement Learning Basics | Intermediate | 7 | 45 min | `m06-supervised` | — |
| **15** | `m15-mlops` | Deployment, MLOps & Real-World AI | Intermediate | 9 | 56 min | `m08-evaluation` | `/experiments/spam-detection` |
| **16** | `m16-responsible` | Responsible AI, Ethics & Critical Thinking | Beginner | 8 | 48 min | `m08-evaluation` | `/experiments/spam-detection` |

---

## Detailed Lesson Inventory

### 01 · Introduction to Artificial Intelligence (`m01-intro-ai`)
1. What is Artificial Intelligence?
2. Traditional Programming vs Machine Learning
3. AI vs Machine Learning vs Deep Learning
4. How Machines Learn from Examples
5. Types of Machine Learning
6. Real-Life Applications
7. Why Machines Make Mistakes
8. Responsible Use of AI

### 02 · Python for Machine Learning (`m02-python-ml`)
1. Variables & Data Types
2. Lists & Dictionaries
3. Loops & Conditionals
4. Functions
5. NumPy Intuition (Vectors & Matrices)
6. Pandas Intuition (Tables & Columns)
7. Plotting Intuition (Visualising Data)
8. Reading Simple ML Code

### 03 · Mathematics for Machine Learning (`m03-math-ml`)
1. Mean, Median & Mode
2. Variance & Standard Deviation
3. Vectors & Dot Product
4. Distance Metrics (Euclidean & Cosine)
5. Matrices & Transformations
6. Probability Basics
7. Conditional Probability & Bayes Intuition
8. Functions & Slopes
9. Gradient Descent Intuition

### 04 · Understanding Data (`m04-understanding-data`)
1. What is a Dataset?
2. Features vs Labels
3. Numerical, Categorical & Text Data
4. Data Quality Issues
5. Missing Values
6. Outliers
7. Data Bias
8. Train, Validation & Test Splits

### 05 · Data Preprocessing (`m05-preprocessing`)
1. Why Raw Data Cannot Go Straight Into Models
2. Handling Missing Data
3. Encoding Categories (Label vs One-Hot)
4. Feature Scaling (Standardisation vs Normalisation)
5. Train-Test Data Leakage
6. Outliers & Cleaning
7. Pipeline Order
8. Preparing Text & Numbers

### 06 · Supervised Learning (`m06-supervised`)
1. Regression vs Classification
2. Linear Regression
3. Logistic Regression
4. K-Nearest Neighbours (KNN)
5. Decision Trees
6. Random Forests
7. Support Vector Machines (SVM Intuition)
8. Naive Bayes (Connects to SMS Spam Lab)
9. Comparing Models

### 07 · Unsupervised Learning (`m07-unsupervised`)
1. Learning Without Labels
2. Clustering Intuition
3. K-Means Clustering
4. Choosing K (Elbow Intuition)
5. Hierarchical Clustering
6. Dimensionality Reduction & PCA Intuition
7. Anomaly Detection
8. Real-World Use Cases

### 08 · Model Evaluation (`m08-evaluation`)
1. Why Accuracy Alone Lies
2. Accuracy
3. Confusion Matrix (TP/TN/FP/FN)
4. Precision & Recall
5. F1 Score
6. ROC & AUC Intuition
7. Regression Metrics (MAE, MSE, RMSE, R²)
8. Overfitting vs Underfitting
9. Bias-Variance Trade-off
10. Cross-Validation

### 09 · Advanced Machine Learning (`m09-advanced-ml`)
1. Hyperparameters
2. Hyperparameter Tuning
3. Ensemble Learning
4. Bagging
5. Boosting
6. Regularisation (L1 / L2 Intuition)
7. Feature Engineering
8. Class Imbalance

### 10 · Deep Learning (`m10-deep-learning`)
1. Introduction to Neural Networks
2. Artificial Neurons
3. Weights and Biases
4. Activation Functions
5. Forward Propagation
6. Loss Functions
7. Backpropagation (Intuition Only)
8. Convolutional Neural Networks (CNN)
9. RNN and LSTM
10. Transfer Learning

### 11 · Natural Language Processing (`m11-nlp`)
1. Introduction to NLP
2. Tokenisation
3. Text Cleaning
4. Bag of Words
5. TF-IDF
6. Word Embeddings
7. Sentiment Analysis
8. Text Classification (SMS Lab Walkthrough)

### 12 · Computer Vision (`m12-vision`)
1. How Computers Represent Images
2. Pixels and Channels
3. Grayscale Images
4. Image Resizing
5. Filters and Edge Detection
6. Image Classification
7. Object Detection
8. Convolutional Neural Networks (MNIST Digit Lab Link)

### 13 · Generative AI & Large Language Models (`m13-genai-llm`)
1. What is Generative AI?
2. Predictive vs Generative Models
3. Tokens & Subword Units
4. Embeddings & Context Geometry
5. Transformers Architecture
6. The Attention Mechanism
7. Large Language Models (LLMs)
8. Prompt Engineering
9. Retrieval-Augmented Generation (RAG)
10. Hallucinations & Limitations

### 14 · Reinforcement Learning Basics (`m14-rl`)
1. Agents and Environments
2. States and Actions
3. Rewards and Penalties
4. Policies
5. Exploration vs Exploitation
6. Q-Learning Intuition
7. Real-Life RL Applications

### 15 · Deployment, MLOps & Real-World AI (`m15-mlops`)
1. From Notebook to App
2. Saving and Loading Models
3. Model Inference
4. APIs for ML Predictions
5. Browser-Based ML (LearnML Case Study)
6. Model Deployment Strategies
7. Monitoring Models
8. Data Drift & Concept Drift
9. Model Retraining & Versioning

### 16 · Responsible AI, Ethics & Critical Thinking (`m16-responsible`)
1. Fairness and Algorithmic Bias
2. Data Privacy & Minimisation
3. Explainability & Transparency
4. Human-in-the-Loop Oversight
5. Model Limitations & Scope
6. Responsible Dataset Usage
7. Ethical AI Development Checklist
8. Real-World Case Studies

---

## Supporting Data Modules
- **Metadata & Dynamic Loader:** `/src/learning/curriculum/index.ts` exports `CURRICULUM_MODULES_META` cleanly for lightweight hub rendering while loading individual module content lazily via `loadCurriculumModule(moduleId)`.
- **Glossary:** `/src/learning/glossary/glossaryData.ts` contains **114 verified terms** linked directly back to module lessons.
- **Bilingual Support:** `/src/learning/translations/hinglish.ts` provides Hinglish editions for **27 high-impact chapters** with automatic English fallback everywhere else.
