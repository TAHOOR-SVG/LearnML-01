import type {
  AiHierarchyLayer,
  LessonModule,
  WorkflowStep,
} from '../types';

export const LEARN_LESSONS: LessonModule[] = [
  {
    id: 'what-is-ml',
    order: 1,
    title: 'What is Machine Learning?',
    summary:
      'Instead of writing rigid if-else rules by hand, Machine Learning lets a computer discover patterns directly from examples.',
    keyTakeaway:
      'Traditional software follows rules written by a human. Machine Learning infers the rules by studying data.',
    explanation: [
      'In conventional programming, a developer writes explicit rules: "If an SMS contains these exact words, move it to spam." That breaks quickly when situations vary.',
      'Machine Learning flips the approach. You supply thousands of past examples along with their outcomes, and an algorithm discovers statistical patterns connecting inputs to outputs.',
    ],
    everydayExample: {
      title: 'Sorting Ripe Fruit',
      scenario:
        'Instead of writing exact colour cutoffs for every lighting condition, you show hundreds of labelled photos of ripe and unripe mangoes so the system learns visual cues.',
    },
    technicalNote: 'Core paradigm: (Examples + Answers) -> Learned Patterns',
    interactiveType: 'ml-vs-rules',
    checkQuestion: {
      prompt: 'How does Machine Learning obtain its decision logic?',
      options: [
        'A programmer types every rule manually.',
        'An algorithm infers patterns from labelled examples.',
        'It guesses at random without data.',
      ],
      correctIndex: 1,
      explanation:
        'ML learns statistical relationships directly from training examples rather than relying solely on hand-coded rules.',
    },
  },
  {
    id: 'supervised-vs-unsupervised',
    order: 2,
    title: 'Supervised vs Unsupervised Learning',
    summary:
      'Supervised learning trains on examples with known answer labels; unsupervised learning finds hidden structure without labels.',
    keyTakeaway:
      'Use supervised learning when you have target labels; use unsupervised learning to group or explore unlabelled data.',
    explanation: [
      'In supervised learning, every training example includes an answer label—like "digit 7", "Spam", or "Apple". The model checks its guesses against those answers.',
      'In unsupervised learning, there are no answer labels. The algorithm explores raw features on its own to cluster similar items or spot anomalies.',
    ],
    everydayExample: {
      title: 'Sorting Library Books',
      scenario:
        'Supervised is shelving books using printed genre stickers. Unsupervised is grouping unlabelled books into piles by shared vocabulary.',
    },
    technicalNote: 'Learnbit Labs: Digits, Spam, KNN, Fruit = Supervised',
    interactiveType: 'supervised-unsupervised',
    checkQuestion: {
      prompt: 'Which scenario describes supervised learning?',
      options: [
        'Grouping customer receipts with no pre-assigned categories.',
        'Training an SMS filter on messages already marked Spam or Legitimate.',
      ],
      correctIndex: 1,
      explanation:
        'Because each training message includes a known Spam/Legitimate label, it is supervised learning.',
    },
  },
  {
    id: 'classification-vs-regression',
    order: 3,
    title: 'Classification vs Regression',
    summary:
      'Classification predicts discrete categories (like Spam or Apple); regression predicts continuous numbers (like temperature or price).',
    keyTakeaway:
      'Ask yourself: is the output a distinct label or a continuous measurement on a number line?',
    explanation: [
      'Classification assigns inputs into one of a fixed set of buckets: digits 0–9, Red vs Blue, or Apple vs Orange.',
      'Regression estimates a numerical quantity that can take values along a range, such as predicting tomorrow’s rainfall in millimetres or house price.',
    ],
    everydayExample: {
      title: 'Weather Forecasts',
      scenario:
        'Predicting "Rain vs Sunny" is classification. Predicting "14.5 mm of rain" is regression.',
    },
    technicalNote: 'Categories -> Classification · Continuous number -> Regression',
    interactiveType: 'classification-regression',
    checkQuestion: {
      prompt: 'Predicting a handwritten drawing as one of digits 0–9 is:',
      options: ['Classification', 'Regression'],
      correctIndex: 0,
      explanation:
        'There are 10 discrete digit categories, making it a multi-class classification problem.',
    },
  },
  {
    id: 'examples-and-datasets',
    order: 4,
    title: 'Datasets & Train/Test Splits',
    summary:
      'A dataset is a collection of examples, typically split into a training set for learning and a held-out test set for honest evaluation.',
    keyTakeaway:
      'Never evaluate a model solely on the same examples it learned from—keep an independent test split.',
    explanation: [
      'Each observation (one SMS, one 28×28 digit, one fruit) is an example. Together they form a dataset.',
      'Engineers hold back roughly 20–25% of examples as an unseen test set so they can check whether learned patterns truly generalize.',
    ],
    everydayExample: {
      title: 'Mock Exam Cards',
      scenario:
        'Study 80 flashcards, then quiz yourself on 20 unseen cards kept sealed in an envelope.',
    },
    technicalNote: 'Typical split: 75–80% Train · 20–25% Held-Out Test',
    interactiveType: 'dataset-split',
    checkQuestion: {
      prompt: 'Why keep a held-out test split separate from training?',
      options: [
        'To check how well the model performs on unseen inputs.',
        'To boost training accuracy artificially.',
      ],
      correctIndex: 0,
      explanation:
        'Evaluating on unseen examples reveals whether the model learned general rules instead of memorizing.',
    },
  },
  {
    id: 'features-and-labels',
    order: 5,
    title: 'Features & Labels',
    summary:
      'Features are the measurable input clues an algorithm inspects. The label is the target answer we want to predict.',
    keyTakeaway:
      'Features are the input clues (X); the label is the target outcome (y).',
    explanation: [
      'Computers cannot read raw objects without numeric features: pixel intensities for digits, TF-IDF word weights for SMS, or weight and sweetness for fruits.',
      'Standardizing features ensures measurements with large scales (like grams) do not drown out smaller scales (like sweetness 1–10).',
    ],
    everydayExample: {
      title: 'Movie Genres',
      scenario:
        'Genres and rating counts are features. Whether a film matches your profile vector drives recommendations.',
    },
    technicalNote: 'Features X = [x₁, x₂, ...] -> Target Label y',
    interactiveType: 'features-labels',
    checkQuestion: {
      prompt: 'In our Fruit Classifier, what is the label?',
      options: [
        'Weight in grams',
        'Apple or Orange category',
        'Sweetness rating',
      ],
      correctIndex: 1,
      explanation:
        'Weight and sweetness are the input features; Apple or Orange is the target label.',
    },
  },
  {
    id: 'how-training-works',
    order: 6,
    title: 'How Training Works',
    summary:
      'Training is a feedback loop: make guesses, measure error with a loss function, and nudge weights to reduce that error.',
    keyTakeaway:
      'Each training epoch shrinks prediction error step by step across the training data.',
    explanation: [
      'A model starts with rough weights and high error. A loss function measures how far off each prediction is from the true label.',
      'Gradient descent nudges weights slightly to lower the loss, repeating across dozens of epochs until boundaries settle.',
    ],
    everydayExample: {
      title: 'Tuning a Guitar String',
      scenario:
        'Pluck, listen to the pitch error, turn the peg slightly, and repeat until the note locks in tune.',
    },
    technicalNote: 'Loop: Predict -> Compute Loss -> Update Weights -> Repeat',
    interactiveType: 'training-loop',
    checkQuestion: {
      prompt: 'What should happen to training loss as gradient descent progresses?',
      options: ['It should generally decrease.', 'It should stay infinite.'],
      correctIndex: 0,
      explanation:
        'Each optimization step nudges weights in the direction that reduces prediction loss.',
    },
  },
  {
    id: 'what-is-a-model',
    order: 7,
    title: 'Models, Algorithms & Inference',
    summary:
      'An algorithm is the training procedure; a trained model is the saved mathematical artifact used later for inference.',
    keyTakeaway:
      'Predictions are probability-weighted estimates on a single input, not guarantees.',
    explanation: [
      'Once trained, a model can be saved as lightweight JSON weights (like digits.json and sms.json) so predictions run directly in your browser.',
      'During inference, the model transforms a brand-new input identically to training data and computes class probabilities.',
    ],
    everydayExample: {
      title: 'Pocket Recipe Chart',
      scenario:
        'Practising 1,000 dishes is training; the concise chart of ratios you keep in the kitchen is the model.',
    },
    technicalNote: 'Inference: Input -> Preprocess -> Model Math -> Scores',
    interactiveType: 'model-vs-algo',
    checkQuestion: {
      prompt: 'A 91% digit score on your drawing represents:',
      options: [
        'Model confidence for that single drawing',
        'Overall model accuracy on 10,000 test images',
      ],
      correctIndex: 0,
      explanation:
        'Single-input softmax scores reflect confidence on that input, separate from dataset-wide test accuracy.',
    },
  },
  {
    id: 'what-is-a-prediction',
    order: 8,
    title: 'Confidence, Similarity & Preprocessing',
    summary:
      'Identical preprocessing between training and inference—and understanding what scores measure—keeps predictions honest.',
    keyTakeaway:
      'Cosine similarity measures genre alignment, not enjoyment; digit softmax sums to 100% even on scribbles.',
    explanation: [
      'Handwriting is centered into 28×28 pixels and text is tokenized identically to training. Skipping preprocessing breaks accuracy.',
      'Always read scores in context: a 90% movie match means shared genre direction, not a guarantee you will love the film.',
    ],
    everydayExample: {
      title: 'Photo Passport Cropping',
      scenario:
        'Passport scanners align and resize faces to a standard frame before comparing landmarks.',
    },
    technicalNote: 'Match inference preprocessing strictly to training format',
    interactiveType: 'prediction-confidence',
    checkQuestion: {
      prompt: 'Why does the Digit lab center your drawing in a 28×28 box?',
      options: [
        'To match the framing of the 60,000 MNIST training digits.',
        'To make every digit look identical.',
      ],
      correctIndex: 0,
      explanation:
        'Consistent preprocessing ensures the neural network receives features aligned like its training images.',
    },
  },
  {
    id: 'what-is-testing',
    order: 9,
    title: 'Testing & Confusion Matrices',
    summary:
      'Testing on unseen examples—and inspecting confusion matrices—reveals exactly which classes get mixed up.',
    keyTakeaway:
      'A confusion matrix shows true labels versus predicted labels so you can diagnose specific mistakes.',
    explanation: [
      'Aggregate numbers hide which classes fail. A confusion matrix highlights pairs like 4 vs 9 or 3 vs 5 that look similar.',
      'Checking mistakes on unseen test rows prevents nasty surprises when real users try the model.',
    ],
    everydayExample: {
      title: 'Subject-by-Subject Report Card',
      scenario:
        'An 88% overall average hides whether you aced algebra and struggled in geometry; a breakdown shows where to focus.',
    },
    technicalNote: 'Diagonal = Correct · Off-diagonal = Specific Confusions',
    interactiveType: 'testing-unseen',
    checkQuestion: {
      prompt: 'Where do correct predictions appear in a confusion matrix?',
      options: ['Along the main diagonal', 'Only in the bottom row'],
      correctIndex: 0,
      explanation:
        'Diagonal cells represent cases where Actual Class equals Predicted Class.',
    },
  },
  {
    id: 'what-is-accuracy',
    order: 10,
    title: 'Accuracy & Class Imbalance',
    summary:
      'Accuracy is the fraction of right predictions—useful on balanced sets, but misleading when one class is rare.',
    keyTakeaway:
      'On imbalanced data, inspect Precision, Recall, and F1 score alongside overall accuracy.',
    explanation: [
      'If 99% of SMS messages are legitimate and 1% are scams, predicting "Legitimate" every time yields 99% accuracy while catching zero scams.',
      'Precision checks how reliable positive flags are; Recall checks how many real positives were caught.',
    ],
    everydayExample: {
      title: 'Rare Rain Alerts',
      scenario:
        'Predicting "No rain" every day in a dry city is 97% accurate yet fails on every rainy day.',
    },
    technicalNote: 'Accuracy = Correct / Total · Check Precision & Recall',
    interactiveType: 'accuracy-imbalance',
    checkQuestion: {
      prompt: 'A dataset is 98% Safe and 2% Spam. A model predicts Safe for everything. Its accuracy is:',
      options: ['98%, even though it catches 0% of Spam', '2%'],
      correctIndex: 0,
      explanation:
        'High accuracy on imbalanced datasets can mask total failure on the minority class.',
    },
  },
  {
    id: 'what-is-overfitting',
    order: 11,
    title: 'Overfitting vs Generalization',
    summary:
      'Overfitting happens when a model memorizes noisy quirks in training examples instead of learning the broader pattern.',
    keyTakeaway:
      'Watch the gap between training score and unseen test score—a huge gap signals overfitting.',
    explanation: [
      'In KNN, K = 1 twists boundaries around every stray outlier (high variance / overfitting). Larger K smooths boundaries.',
      'Good ML balances flexibility and simplicity so predictions hold steady on fresh inputs.',
    ],
    everydayExample: {
      title: 'Memorizing Practice Problems',
      scenario:
        'Memorizing question #3’s exact numbers fails the moment an exam swaps 5 apples for 7 oranges.',
    },
    technicalNote: 'Train 99% vs Test 64% -> Classic Overfitting',
    interactiveType: 'overfitting-curve',
    checkQuestion: {
      prompt: 'Which symptom best indicates overfitting?',
      options: [
        'Very high training accuracy paired with much lower test accuracy',
        'Equal accuracy on training and unseen test splits',
      ],
      correctIndex: 0,
      explanation:
        'Overfitting shines on memorized training rows but drops sharply on unseen test examples.',
    },
  },
  {
    id: 'why-predictions-wrong',
    order: 12,
    title: 'Data Quality & Model Limitations',
    summary:
      'Models fail when training labels are wrong ("garbage in, garbage out"), vocabulary is missing, or inputs drift from training data.',
    keyTakeaway:
      'ML models project statistical patterns—they cannot reason with common sense or verify real-world safety.',
    explanation: [
      'Mislabeled training data shifts decision boundaries off course, as you can prove live in the Train Your First Classifier lab.',
      'Closed-set classifiers (like 0–9 digits) still score scribbles up to 100%, and SMS filters miss scams phrased with unseen words.',
    ],
    everydayExample: {
      title: 'Mislabeled Flashcards',
      scenario:
        'If four flashcards in your deck have wrong answers printed on the back, you learn those mistakes faithfully.',
    },
    technicalNote: 'Garbage In, Garbage Out · Verify Human Judgment',
    interactiveType: 'data-quality',
    checkQuestion: {
      prompt: 'What happens if training examples carry incorrect labels?',
      options: [
        'The model learns distorted boundaries from those wrong labels.',
        'The algorithm automatically detects and corrects every label.',
      ],
      correctIndex: 0,
      explanation:
        'Supervised algorithms treat training labels as truth; noisy or mislabeled data directly degrades predictions.',
    },
  },
];

export const ML_WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: 'collect-data',
    stepNumber: 1,
    title: 'Collect Data',
    shortDesc: 'Gather representative examples',
    fullExplanation:
      'Gather real, diverse examples that mirror the problem you want to solve. Better coverage across edge cases prevents blind spots later.',
    practicalExample:
      'Collecting thousands of labelled SMS messages including everyday chats and varied spam styles.',
    keyQuestion:
      'Does our data fairly represent everyone and every scenario the model will encounter?',
  },
  {
    id: 'prepare-data',
    stepNumber: 2,
    title: 'Prepare Data',
    shortDesc: 'Clean, normalize, and split',
    fullExplanation:
      'Clean missing values, convert raw text or pixels into consistent numeric features, and split records into training and testing sets.',
    practicalExample:
      'Centering a hand-drawn canvas stroke and downsampling it into a normalized 28×28 grayscale grid.',
    keyQuestion:
      'Are training and testing splits strictly separated so no test answers leak into training?',
  },
  {
    id: 'train-model',
    stepNumber: 3,
    title: 'Train Model',
    shortDesc: 'Learn patterns from examples',
    fullExplanation:
      'Feed training examples into a chosen algorithm so it adjusts internal weights or builds similarity structures that minimize errors.',
    practicalExample:
      'Computing word likelihood ratios in Naive Bayes or fitting neural weights on MNIST.',
    keyQuestion:
      'Is the model learning general patterns rather than memorizing random training noise?',
  },
  {
    id: 'test-model',
    stepNumber: 4,
    title: 'Test Model',
    shortDesc: 'Verify on unseen examples',
    fullExplanation:
      'Run the trained model on the locked-away test dataset to measure how well it generalizes to inputs it has never seen.',
    practicalExample:
      'Measuring how often a digit classifier confuses a handwritten "5" for an "8" across 10,000 test digits.',
    keyQuestion:
      'Does test performance stay strong when evaluated on unfamiliar examples?',
  },
  {
    id: 'make-predictions',
    stepNumber: 5,
    title: 'Make Predictions',
    shortDesc: 'Run inference on new inputs',
    fullExplanation:
      'Deploy the validated model so users can supply fresh inputs and receive predictions paired with clear explanations or probabilities.',
    practicalExample:
      'Returning the top 5 most similar movies based on cosine distance to your selected favourites.',
    keyQuestion:
      'Are incoming user inputs preprocessed identically to the original training data?',
  },
  {
    id: 'evaluate-results',
    stepNumber: 6,
    title: 'Evaluate Results',
    shortDesc: 'Audit errors and iterate',
    fullExplanation:
      'Monitor mistakes, inspect false positives and false negatives, check for drift or imbalance, and refine data over time.',
    practicalExample:
      'Checking whether a spam detector wrongly flags legitimate delivery alerts and updating training examples.',
    keyQuestion:
      'What happens when the model is wrong, and how do we catch and fix those errors?',
  },
];

export const AI_ML_DL_LAYERS: AiHierarchyLayer[] = [
  {
    id: 'ai',
    name: 'Artificial Intelligence (AI)',
    shortLabel: 'Broadest Field',
    definition:
      'The overarching discipline of building machines capable of tasks we associate with human intelligence—reasoning, planning, perception, or language.',
    howItWorks:
      'Includes both hand-coded expert rules (like early chess engines) and data-driven learning systems.',
    examples: [
      'Rule-based game search algorithms',
      'Automated route-finding planners',
      'Expert diagnostic checklists',
    ],
  },
  {
    id: 'ml',
    name: 'Machine Learning (ML)',
    shortLabel: 'Subset of AI',
    definition:
      'A branch of AI where systems learn statistical patterns from historical data instead of relying purely on manually written rules.',
    howItWorks:
      'Uses structured features and mathematical algorithms—such as Naive Bayes, K-Nearest Neighbours, Logistic Regression, or Cosine Similarity.',
    examples: [
      'Spam filtering with TF-IDF & Naive Bayes',
      'Movie recommendations via Cosine Similarity',
      '2D classification with K-Nearest Neighbours',
    ],
  },
  {
    id: 'dl',
    name: 'Deep Learning (DL)',
    shortLabel: 'Subset of ML',
    definition:
      'A specialized family of Machine Learning built on multi-layered artificial neural networks that automatically extract patterns from raw data.',
    howItWorks:
      'Stacks connected layers of mathematical nodes; earlier layers detect edges and curves while deeper layers combine them into shapes.',
    examples: [
      'Handwritten digit recognition on raw pixels (MNIST)',
      'Speech-to-text acoustic models',
      'Medical image pattern detection',
    ],
  },
];
