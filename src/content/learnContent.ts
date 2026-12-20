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
      'In conventional programming, a developer writes explicit instructions: "If an email contains these exact words, move it to spam." That breaks quickly when situations vary or language evolves.',
      'Machine Learning flips the approach. You give the computer thousands of historical examples along with their outcomes, and an algorithm searches for statistical patterns connecting inputs to outputs.',
      'Once those patterns are captured, the system can make educated guesses about brand-new examples it has never seen before.',
    ],
    everydayExample: {
      title: 'Sorting Ripe Fruit',
      scenario:
        'Rather than programming exact RGB color thresholds for every lighting condition, you show a system hundreds of labeled photos of ripe and unripe mangoes so it learns the visual cues on its own.',
    },
    technicalNote: 'Core paradigm: (Data + Known Answers) -> Learned Pattern Rules',
  },
  {
    id: 'examples-and-datasets',
    order: 2,
    title: 'What are Examples and Datasets?',
    summary:
      'An example is a single recorded observation. A dataset is an organized collection of many examples used to teach and test a system.',
    keyTakeaway:
      'A model is only as reliable as the dataset it learns from: clean, diverse examples lead to better generalization.',
    explanation: [
      'Every machine learning task begins with observations called examples (sometimes called samples or rows). One email message, one movie profile, or one 28x28 handwritten digit image is a single example.',
      'When hundreds or thousands of these examples are gathered into a structured table or file, they form a dataset.',
      'Practitioners normally divide a dataset into separate portions: a training set for learning patterns and a testing set kept aside to check whether the learned patterns actually work on fresh data.',
    ],
    everydayExample: {
      title: 'Flashcards for Exam Prep',
      scenario:
        'Each individual flashcard is one example. The full deck of 500 flashcards is your dataset—and you hold 100 cards back for a mock test at the end.',
    },
    technicalNote: 'Typical split: 80% Training Set · 20% Held-Out Test Set',
  },
  {
    id: 'features-and-labels',
    order: 3,
    title: 'What are Features and Labels?',
    summary:
      'Features are the measurable clues an algorithm inspects. The label is the target answer you want the machine to predict.',
    keyTakeaway:
      'Features are the input clues (X); the label is the target outcome (y).',
    explanation: [
      'To learn patterns, a computer needs observations broken down into measurable properties called features. For a house, features might include floor area, number of rooms, and neighborhood distance to transit.',
      'The label is the answer attached to each training example—such as the final sale price of that house, or whether a message was spam or legitimate.',
      'Not every task uses labels. In supervised learning, labels guide the algorithm. In unsupervised learning, the system explores features without pre-existing labels to find natural groupings.',
    ],
    everydayExample: {
      title: 'Predicting Movie Similarity',
      scenario:
        'Genres, director, release era, and thematic keywords act as features. Whether a viewer enjoys a recommended film serves as the feedback signal.',
    },
    technicalNote: 'Notation: Features X = [x1, x2, ..., xn]  ->  Target Label y',
  },
  {
    id: 'how-training-works',
    order: 4,
    title: 'How Training Works',
    summary:
      'Training is an iterative feedback loop where the algorithm makes guesses, measures how far off they were, and adjusts its internal numbers.',
    keyTakeaway:
      'Training reduces prediction error step by step across repeated passes through the training examples.',
    explanation: [
      'At the start of training, a learning algorithm knows nothing. Its internal parameters (often called weights) begin with rough or random starting values, so its initial guesses are poor.',
      'For each batch of training examples, the algorithm compares its guess against the true label using a mathematical error score called a loss function.',
      'An optimization step nudges the internal weights slightly in the direction that lowers the error. Repeating this cycle across many examples gradually sharpens the decision boundaries.',
    ],
    everydayExample: {
      title: 'Tuning Radio Static',
      scenario:
        'You turn a dial, listen to how clear the voice sounds, and turn slightly left or right until static drops to a minimum. Each small turn is an optimization update.',
    },
    technicalNote: 'Loop: Guess -> Measure Loss -> Adjust Parameters -> Repeat',
  },
  {
    id: 'what-is-a-model',
    order: 5,
    title: 'What is a Model?',
    summary:
      'A model is the saved mathematical artifact produced after training—holding the learned rules or parameters ready for new inputs.',
    keyTakeaway:
      'An algorithm is the recipe for learning; the trained model is the finished tool produced by running that recipe on data.',
    explanation: [
      'Beginners often mix up algorithms and models. An algorithm—such as Naive Bayes, K-Nearest Neighbors, or a Neural Network—is the general learning procedure.',
      'When you run that algorithm on a specific dataset, it outputs a trained model: a compact file of learned weights, word probabilities, or feature vectors.',
      'In browser-based apps like LearnML, a trained model can be stored as a lightweight JSON weight file or a TensorFlow.js graph so predictions run locally without sending your inputs away.',
    ],
    everydayExample: {
      title: 'A Compact Reference Guide',
      scenario:
        'Reading 10,000 recipes is the training process. The single pocket chart summarizing flavor pairings and baking ratios that you keep in the kitchen is the model.',
    },
    technicalNote: 'Artifacts: JSON weight dictionaries · TF.js graph layers',
  },
  {
    id: 'what-is-a-prediction',
    order: 6,
    title: 'What is a Prediction?',
    summary:
      'A prediction (inference) is the output a trained model produces when given a brand-new input it has never seen during training.',
    keyTakeaway:
      'Predictions are probability-weighted estimates, not guaranteed certainties.',
    explanation: [
      'Once training finishes, the model stops updating its weights. When a user draws a digit or pastes a text message, the system converts that raw input into the exact same feature format used during training.',
      'The model runs a quick mathematical calculation over those features and outputs either a continuous value (like a temperature forecast) or class probabilities (like 89% chance of digit 7).',
      'Because inputs in the real world can be messy or ambiguous, responsible interfaces show confidence or caveats alongside a prediction rather than pretending the machine is infallible.',
    ],
    everydayExample: {
      title: 'Recognizing Messy Handwriting',
      scenario:
        'A hastily written "4" might look slightly like a "9". A well-behaved classifier assigns probabilities to every digit 0–9 instead of claiming absolute certainty.',
    },
    technicalNote: 'Inference pipeline: Raw Input -> Feature Vector -> Model Math -> Output',
  },
  {
    id: 'what-is-testing',
    order: 7,
    title: 'What is Testing?',
    summary:
      'Testing evaluates a trained model on unseen data that was strictly locked away during training to verify real-world usefulness.',
    keyTakeaway:
      'Evaluating a model only on data it already trained on gives a misleadingly optimistic impression.',
    explanation: [
      'Imagine a student who memorizes the exact wording of 50 practice questions and scores 100% on those same 50 questions. That does not prove they understand the subject.',
      'The same trap exists in Machine Learning. Testing must happen on a separate held-out test dataset that never influenced the model weights.',
      'By inspecting errors on unseen test examples—for example, seeing which digits get confused most often—engineers discover weak spots before releasing a system.',
    ],
    everydayExample: {
      title: 'Unseen Mock Exam',
      scenario:
        'Your study notes stay closed while you take a fresh set of questions written in a slightly different style. Only that score reflects real readiness.',
    },
    technicalNote: 'Golden rule: Never fit preprocessing or weights on the test split.',
  },
  {
    id: 'what-is-accuracy',
    order: 8,
    title: 'What is Accuracy?',
    summary:
      'Accuracy measures the fraction of test predictions that match the true label—useful as a starting point, but incomplete on imbalanced data.',
    keyTakeaway:
      'High overall accuracy can hide serious failures when one outcome is much rarer than another.',
    explanation: [
      'Accuracy is straightforward: divide the number of correct predictions by the total number of test examples. If a digit classifier gets 96 out of 100 test images right, its accuracy is 96%.',
      'However, accuracy alone can deceive you. Suppose 99% of incoming messages are normal and only 1% are dangerous phishing attempts. A broken system that blindly labels every single message "normal" would still achieve 99% accuracy while missing 100% of phishing threats.',
      'That is why engineers also track precision (when it flags spam, how often is it right?) and recall (out of all real spam, how much did it catch?).',
    ],
    everydayExample: {
      title: 'Rare Weather Alerts',
      scenario:
        'In a desert where it rains 3 days a year, predicting "sunny every day" is 99% accurate—yet completely useless on the days residents actually need an umbrella.',
    },
    technicalNote: 'Accuracy = Correct Predictions / Total Test Examples',
  },
  {
    id: 'what-is-overfitting',
    order: 9,
    title: 'What is Overfitting?',
    summary:
      'Overfitting happens when a model memorizes random noise and quirks in its training data instead of learning the underlying pattern.',
    keyTakeaway:
      'An overfitted model scores remarkably high on training examples yet fails sharply on new, slightly different inputs.',
    explanation: [
      'Every real-world dataset contains minor noise—smudges on scanned digits, typos in messages, or one-off outliers. A model with too much flexibility can twist its decision boundary around every single stray point.',
      'When that happens, training error drops near zero, creating the illusion of perfection. Yet the moment a fresh test example arrives, the over-complicated boundary misclassifies it.',
      'Conversely, underfitting happens when a model is too simple to capture the real pattern at all. Good Machine Learning balances simplicity and flexibility.',
    ],
    everydayExample: {
      title: 'Memorizing Door Numbers Instead of Directions',
      scenario:
        'If you memorize that "every green house on Elm Street is a café", that rule works for your block—and fails immediately the moment you walk one street over.',
    },
    technicalNote: 'Symptom: Training accuracy ~99% vs. Test accuracy ~71%',
  },
  {
    id: 'why-predictions-wrong',
    order: 10,
    title: 'Why Predictions Can Be Wrong',
    summary:
      'Machine Learning systems make errors due to biased data, missing context, distribution shifts, and ambiguous edge cases.',
    keyTakeaway:
      'Models do not reason like humans; they project statistical patterns from past data onto present inputs.',
    explanation: [
      'Data Shift: A spam filter trained on 2015 promotional slang struggles when scammers switch to new phrasing or subtle social engineering.',
      'Sampling Bias: If a dataset under-represents certain handwriting styles, accents, or user groups, predictions for those groups degrade silently.',
      'Missing Context: A text classifier examining isolated words cannot always tell sarcasm from genuine praise, or a harmless security alert from a fraudulent link.',
      'Knowing why models fail helps builders design human-in-the-loop checks, clear confidence boundaries, and regular model audits.',
    ],
    everydayExample: {
      title: 'Outdated Movie Tastes',
      scenario:
        'A movie recommender trained only on your childhood favorites keeps suggesting animated adventures even years later until new examples update your profile.',
    },
    technicalNote: 'Common error sources: Dataset bias · Concept drift · Ambiguity',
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
      'Collecting thousands of labeled SMS messages including both everyday chats and varied spam formats.',
    keyQuestion: 'Does our data fairly represent everyone and every scenario the model will encounter?',
  },
  {
    id: 'prepare-data',
    stepNumber: 2,
    title: 'Prepare Data',
    shortDesc: 'Clean, normalize, and split',
    fullExplanation:
      'Clean missing values, convert raw text or pixels into consistent numeric features, and split records into training and testing sets.',
    practicalExample:
      'Centering a hand-drawn canvas stroke and downsampling it into a normalized 28x28 grayscale grid.',
    keyQuestion: 'Are training and testing splits strictly separated so no test answers leak into training?',
  },
  {
    id: 'train-model',
    stepNumber: 3,
    title: 'Train Model',
    shortDesc: 'Learn patterns from examples',
    fullExplanation:
      'Feed training examples into a chosen algorithm so it adjusts internal weights or builds similarity structures that minimize errors.',
    practicalExample:
      'Computing word likelihood ratios in Multinomial Naive Bayes or adjusting neural network weights on MNIST.',
    keyQuestion: 'Is the model learning general patterns rather than memorizing random training noise?',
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
    keyQuestion: 'Does test performance stay strong when evaluated on unfamiliar examples?',
  },
  {
    id: 'make-predictions',
    stepNumber: 5,
    title: 'Make Predictions',
    shortDesc: 'Run inference on new inputs',
    fullExplanation:
      'Deploy the validated model so users can supply fresh inputs and receive predictions paired with clear explanations or probabilities.',
    practicalExample:
      'Returning the top 5 most similar movies based on cosine distance to your selected favorites.',
    keyQuestion: 'Are incoming user inputs preprocessed identically to the original training data?',
  },
  {
    id: 'evaluate-results',
    stepNumber: 6,
    title: 'Evaluate Results',
    shortDesc: 'Audit errors and iterate',
    fullExplanation:
      'Monitor mistakes, inspect false positives and false negatives, check for fairness or drift, and refine data or features over time.',
    practicalExample:
      'Checking whether a spam detector wrongly flags legitimate delivery alerts and updating training examples.',
    keyQuestion: 'What happens when the model is wrong, and how do we catch and fix those errors?',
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
      'Includes both hand-coded expert rules (like early chess engines or decision trees written by humans) and learning-based approaches.',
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
      'Uses structured features and mathematical algorithms—such as Naive Bayes, K-Nearest Neighbors, or Cosine Similarity—to map inputs to outputs.',
    examples: [
      'Spam filtering with TF-IDF & Naive Bayes',
      'Movie recommendations via Cosine Similarity',
      '2D classification with K-Nearest Neighbors',
    ],
  },
  {
    id: 'dl',
    name: 'Deep Learning (DL)',
    shortLabel: 'Subset of ML',
    definition:
      'A specialized family of Machine Learning built on multi-layered artificial neural networks that automatically extract complex features from raw data.',
    howItWorks:
      'Stacks many layers of connected mathematical nodes; early layers detect simple edges or textures while deeper layers combine them into shapes and concepts.',
    examples: [
      'Handwritten digit recognition on raw pixels (MNIST)',
      'Speech-to-text acoustic models',
      'Medical image anomaly detection',
    ],
  },
];
