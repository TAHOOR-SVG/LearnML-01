import type { QuizQuestionDraft } from '../types';

export const QUIZ_TOPICS = [
  'Basic Machine Learning',
  'Supervised Learning',
  'Feature Extraction',
  'Handwriting Recognition',
  'Spam Detection',
  'Recommendation Systems',
  'KNN',
  'Training and Testing',
  'Model Limitations',
] as const;

export const QUIZ_QUESTIONS: QuizQuestionDraft[] = [
  // 1. Basic Machine Learning (3)
  {
    id: 'ml-1',
    topic: 'Basic Machine Learning',
    prompt:
      'How does Machine Learning differ from traditional rule-based programming?',
    options: [
      {
        id: 'a',
        text: 'A human manually writes every if-else condition for every case.',
      },
      {
        id: 'b',
        text: 'An algorithm learns statistical patterns directly from examples and labels.',
      },
      {
        id: 'c',
        text: 'The computer guesses randomly without inspecting any past data.',
      },
      {
        id: 'd',
        text: 'The hardware automatically rewires itself without code.',
      },
    ],
    correctOptionId: 'b',
    explanation:
      'Machine Learning infers decision patterns from labelled or structured data instead of relying on hand-written if-else chains.',
    misconception:
      'ML does not magically understand meaning; it fits numerical patterns from historical examples.',
    suggestedLessonId: 'what-is-ml',
  },
  {
    id: 'ml-2',
    topic: 'Basic Machine Learning',
    prompt: 'What is the difference between a learning algorithm and a trained model?',
    options: [
      {
        id: 'a',
        text: 'The algorithm is the learning recipe; the model is the saved weights produced after training.',
      },
      {
        id: 'b',
        text: 'They are two identical words for the raw CSV dataset.',
      },
      {
        id: 'c',
        text: 'A model runs only during training, while an algorithm runs only on test data.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Running a general algorithm (like Naive Bayes or Logistic Regression) on a dataset produces a concrete trained model (weights and parameters).',
    misconception:
      'Downloading digits.json loads the already-trained model weights, not a blank algorithm.',
    suggestedLessonId: 'what-is-a-model',
  },
  {
    id: 'ml-3',
    topic: 'Basic Machine Learning',
    prompt: 'How do AI, Machine Learning, and Deep Learning relate to one another?',
    options: [
      {
        id: 'a',
        text: 'Deep Learning is a neural-network subset of Machine Learning, which is a subset of AI.',
      },
      {
        id: 'b',
        text: 'Artificial Intelligence is a small subset inside Deep Learning.',
      },
      {
        id: 'c',
        text: 'Machine Learning and Deep Learning are completely unrelated to AI.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'AI is the broadest field, Machine Learning learns patterns from data, and Deep Learning uses multi-layer neural networks.',
    misconception:
      'Not all AI uses Deep Learning; simple rule engines and shallow ML models are also AI/ML.',
    suggestedLessonId: 'what-is-ml',
  },

  // 2. Supervised Learning (3)
  {
    id: 'sup-1',
    topic: 'Supervised Learning',
    prompt: 'What makes a task "supervised learning"?',
    options: [
      {
        id: 'a',
        text: 'Training examples are paired with known target answers (labels).',
      },
      {
        id: 'b',
        text: 'A human must manually approve every single live prediction.',
      },
      {
        id: 'c',
        text: 'The dataset contains zero target answers or categories.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'In supervised learning, each training input comes with a ground-truth label so the model can measure error and adjust.',
    misconception:
      'Supervised means the training dataset has answer labels—not that a person watches the screen while it runs.',
    suggestedLessonId: 'supervised-vs-unsupervised',
  },
  {
    id: 'sup-2',
    topic: 'Supervised Learning',
    prompt:
      'Predicting whether a fruit is an "Apple" or an "Orange" is an example of which task?',
    options: [
      { id: 'a', text: 'Classification (predicting discrete categories)' },
      { id: 'b', text: 'Regression (predicting a continuous number)' },
      { id: 'c', text: 'Unsupervised clustering with no labels' },
    ],
    correctOptionId: 'a',
    explanation:
      'Classification predicts a discrete class label such as Apple vs Orange or Spam vs Legitimate.',
    misconception:
      'Classification outputs discrete categories (or probabilities over them), while regression outputs continuous quantities like price or temperature.',
    suggestedLessonId: 'classification-vs-regression',
  },
  {
    id: 'sup-3',
    topic: 'Supervised Learning',
    prompt:
      'In supervised training, what role does the loss function play during each epoch?',
    options: [
      {
        id: 'a',
        text: 'It measures how far predictions are from the true labels so weights can improve.',
      },
      {
        id: 'b',
        text: 'It deletes misclassified examples from the training table.',
      },
      {
        id: 'c',
        text: 'It locks the weights before training even starts.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Gradient descent checks the loss score and nudges weights in the direction that lowers prediction error.',
    misconception:
      'Models do not erase bad guesses; they numerically adjust weights using the loss gradient.',
    suggestedLessonId: 'how-training-works',
  },

  // 3. Feature Extraction (3)
  {
    id: 'feat-1',
    topic: 'Feature Extraction',
    prompt:
      'In our Fruit Classifier, what are "Weight (g)" and "Sweetness (1–10)" called?',
    options: [
      { id: 'a', text: 'Features (measurable input clues)' },
      { id: 'b', text: 'Target labels' },
      { id: 'c', text: 'Confusion matrix cells' },
    ],
    correctOptionId: 'a',
    explanation:
      'Features (X) are the measurable properties fed into a model to predict the label (y).',
    misconception:
      'Labels are the outcome we want to predict (Apple/Orange), whereas features are the clues we measure.',
    suggestedLessonId: 'features-and-labels',
  },
  {
    id: 'feat-2',
    topic: 'Feature Extraction',
    prompt:
      'Why do we standardize features (like grams vs 1–10 sweetness) using training-split statistics before gradient descent?',
    options: [
      {
        id: 'a',
        text: 'So large-scale numbers like 200g do not overpower small-scale numbers like 8.0, without leaking test info.',
      },
      {
        id: 'b',
        text: 'To turn every Apple label into an Orange label.',
      },
      {
        id: 'c',
        text: 'Because test data should determine the training mean and standard deviation.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Standardizing puts features on a comparable scale, and computing mean/std strictly on the training split prevents test-data leakage.',
    misconception:
      'Computing scaling stats across the whole dataset leaks information from the test set into training.',
    suggestedLessonId: 'features-and-labels',
  },
  {
    id: 'feat-3',
    topic: 'Feature Extraction',
    prompt:
      'What does TF-IDF do when turning an SMS text message into numerical features?',
    options: [
      {
        id: 'a',
        text: 'Weights informative words higher while down-weighting common filler words.',
      },
      {
        id: 'b',
        text: 'Translates English SMS messages into 28×28 pixel images.',
      },
      {
        id: 'c',
        text: 'Verifies whether website links inside the SMS are safe.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'TF-IDF reflects how often a word appears in the message balanced against how rare it is across the corpus.',
    misconception:
      'TF-IDF inspects token statistics only; it cannot follow URLs or check website reputation.',
    suggestedLessonId: 'features-and-labels',
  },

  // 4. Handwriting Recognition (3)
  {
    id: 'dig-1',
    topic: 'Handwriting Recognition',
    prompt: 'What exact numerical input reaches the MNIST digit neural network?',
    options: [
      { id: 'a', text: 'A normalized grid of 784 pixel intensities (28 × 28)' },
      { id: 'b', text: 'A vector of English words describing the drawing' },
      { id: 'c', text: 'The raw browser mouse speed in milliseconds' },
    ],
    correctOptionId: 'a',
    explanation:
      'Your canvas stroke is grayscaled, cropped, centered, and resampled to a 28×28 grid of 784 numbers.',
    misconception:
      'The neural network never sees raw vector strokes—only the 28×28 grid.',
    suggestedLessonId: 'what-is-a-prediction',
  },
  {
    id: 'dig-2',
    topic: 'Handwriting Recognition',
    prompt:
      'Why do we crop and center the drawn digit inside a 28×28 frame before inference?',
    options: [
      {
        id: 'a',
        text: 'To match how MNIST training digits were centered and scaled.',
      },
      {
        id: 'b',
        text: 'To delete thin strokes before the network runs.',
      },
      {
        id: 'c',
        text: 'So all 10 digits receive equal 10% probabilities.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Preprocessing at inference time must match how the original 60,000 training images were framed.',
    misconception:
      'Drawing far off-center without centering would cause poor accuracy because the network expects centered digits.',
    suggestedLessonId: 'what-is-a-prediction',
  },
  {
    id: 'dig-3',
    topic: 'Handwriting Recognition',
    prompt:
      'If the digit network outputs 92% for "7" on a drawing, what does that 92% represent?',
    options: [
      {
        id: 'a',
        text: 'The model confidence score on that single input, not overall model accuracy.',
      },
      {
        id: 'b',
        text: 'The overall test accuracy of the MNIST model across all users.',
      },
      {
        id: 'c',
        text: 'A guarantee that the drawing cannot possibly be anything else.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Softmax outputs represent per-input class scores summing to 100%, whereas overall model accuracy is measured on the 10,000-image test set.',
    misconception:
      'Never confuse a single prediction confidence score with overall test-set accuracy.',
    suggestedLessonId: 'what-is-a-prediction',
  },

  // 5. Spam Detection (3)
  {
    id: 'spam-1',
    topic: 'Spam Detection',
    prompt:
      'What happens in our SMS classifier if every word you type is outside its 7,722-word vocabulary?',
    options: [
      {
        id: 'a',
        text: 'The model has no word evidence and prompts for English words it recognises.',
      },
      {
        id: 'b',
        text: 'It automatically downloads new definitions from the internet.',
      },
      {
        id: 'c',
        text: 'It proves the message is 100% safe.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Unseen tokens carry zero weight in a closed vocabulary, so Learnbit warns that no recognised clues were found.',
    misconception:
      'Unknown slang or emojis do not retrain the classifier or guarantee safety.',
    suggestedLessonId: 'why-predictions-wrong',
  },
  {
    id: 'spam-2',
    topic: 'Spam Detection',
    prompt:
      'Why can adding legitimate words alongside a word like "Congratulations" drop the spam score dramatically?',
    options: [
      {
        id: 'a',
        text: 'Naive Bayes combines contributions from all recognised words, not just one keyword.',
      },
      {
        id: 'b',
        text: 'The classifier only inspects the very last word of a sentence.',
      },
      {
        id: 'c',
        text: 'The word "Congratulations" has zero weight in the vocabulary.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Each word pushes the log-odds toward Spam or Legitimate; surrounding safe tokens like "assignment" or "completed" counterbalance trigger words.',
    misconception:
      'Modern statistical filters weigh multiple clues together rather than acting as a one-word blacklist.',
    suggestedLessonId: 'features-and-labels',
  },
  {
    id: 'spam-3',
    topic: 'Spam Detection',
    prompt:
      'A suspicious text receives a 12% spam score in the lab. Should you trust its link automatically?',
    options: [
      {
        id: 'a',
        text: 'No—historical SMS word patterns cannot verify link safety or catch every modern scam.',
      },
      {
        id: 'b',
        text: 'Yes—any score below 50% guarantees the sender is legitimate.',
      },
      {
        id: 'c',
        text: 'Yes—because Naive Bayes visits the URL in the background.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Word-frequency classifiers miss novel phrasing and phishing tricks; never use an educational demo for real security decisions.',
    misconception:
      'Low spam probability only means fewer spam-associated words matched historical SMS data.',
    suggestedLessonId: 'why-predictions-wrong',
  },

  // 6. Recommendation Systems (3)
  {
    id: 'rec-1',
    topic: 'Recommendation Systems',
    prompt: 'What does a 100% genre match in the Movie Recommender actually mean?',
    options: [
      {
        id: 'a',
        text: 'The candidate film’s genre vector points in the exact same direction as your liked profile.',
      },
      {
        id: 'b',
        text: 'A guarantee that you will personally rate the film 5 stars.',
      },
      {
        id: 'c',
        text: 'That the film was released in the exact same month.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Cosine similarity measures geometric angle between genre vectors—not personal taste, acting quality, or enjoyment.',
    misconception:
      'High genre alignment does not prove a movie is good or that a viewer will enjoy it.',
    suggestedLessonId: 'what-is-a-prediction',
  },
  {
    id: 'rec-2',
    topic: 'Recommendation Systems',
    prompt:
      'How does adding a Comedy movie after picking a Sci-Fi movie change the recommendation list?',
    options: [
      {
        id: 'a',
        text: 'Your taste vector shifts toward both Sci-Fi and Comedy, surfacing films that blend or share those genres.',
      },
      {
        id: 'b',
        text: 'It deletes your first Sci-Fi selection from memory.',
      },
      {
        id: 'c',
        text: 'It retrains a deep neural network from scratch.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Each picked film adds +1 to its genre weights, rotating your taste vector so cosine similarity updates immediately.',
    misconception:
      'Content-based vector matching updates deterministically without running gradient descent.',
    suggestedLessonId: 'features-and-labels',
  },
  {
    id: 'rec-3',
    topic: 'Recommendation Systems',
    prompt:
      'In Learnbit’s Movie Recommender, what breaks ties when two films have the exact same cosine genre score?',
    options: [
      {
        id: 'a',
        text: 'The film with more MovieLens user ratings ranks higher.',
      },
      { id: 'b', text: 'Alphabetical order of the director’s first name.' },
      { id: 'c', text: 'Random coin flips on every page reload.' },
    ],
    correctOptionId: 'a',
    explanation:
      'Sorting uses cosine score first, then falls back to MovieLens rating count (`b.f[2] - a.f[2]`).',
    misconception:
      'The tie-breaker uses rating count (popularity), not average star rating.',
    suggestedLessonId: 'what-is-a-model',
  },

  // 7. KNN (3)
  {
    id: 'knn-1',
    topic: 'KNN',
    prompt:
      'With K = 3 in the KNN Playground, the three nearest points are 2 Blue and 1 Red. What does KNN predict?',
    options: [
      { id: 'a', text: 'Blue' },
      { id: 'b', text: 'Red' },
      { id: 'c', text: 'Neither—KNN refuses when points disagree' },
    ],
    correctOptionId: 'a',
    explanation:
      'KNN takes a majority vote among the K closest points: 2 Blue beats 1 Red.',
    misconception:
      'Even if the single closest point is Red, K=3 lets the next two Blue neighbours outvote it.',
    suggestedLessonId: 'what-is-a-model',
  },
  {
    id: 'knn-2',
    topic: 'KNN',
    prompt:
      'What is the main risk of setting K = 1 when your dataset contains noisy outliers?',
    options: [
      {
        id: 'a',
        text: 'One stray mislabeled dot creates an isolated pocket of wrong predictions (overfitting).',
      },
      {
        id: 'b',
        text: 'The decision boundary becomes an overly smooth straight line.',
      },
      {
        id: 'c',
        text: 'KNN takes ten times longer to train gradient epochs.',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'At K = 1, the single closest neighbour decides everything, making the boundary hyper-sensitive to noise.',
    misconception:
      'Raising K smooths noisy pockets by averaging votes across more neighbours.',
    suggestedLessonId: 'what-is-overfitting',
  },
  {
    id: 'knn-3',
    topic: 'KNN',
    prompt:
      'In an imbalanced dataset with 10 Blue points and 3 Red points, what happens if K is set very high (like K = 9)?',
    options: [
      {
        id: 'a',
        text: 'The abundant Blue majority can outvote small Red clusters even near Red points.',
      },
      {
        id: 'b',
        text: 'Red points automatically get triple voting weight.',
      },
      { id: 'c', text: 'KNN ignores distance and picks randomly.' },
    ],
    correctOptionId: 'a',
    explanation:
      'When K exceeds the size of a minority cluster, neighbours from the larger Blue group flood the vote.',
    misconception:
      'Standard unweighted KNN gives every one of the K neighbours an equal vote regardless of class size.',
    suggestedLessonId: 'what-is-accuracy',
  },

  // 8. Training and Testing (3)
  {
    id: 'tt-1',
    topic: 'Training and Testing',
    prompt: 'Why must test examples stay strictly separated from training examples?',
    options: [
      {
        id: 'a',
        text: 'To verify how well the model generalizes to unseen data it never memorized.',
      },
      {
        id: 'b',
        text: 'To make the training accuracy look higher.',
      },
      { id: 'c', text: 'To shrink the file size of the model.' },
    ],
    correctOptionId: 'a',
    explanation:
      'Testing on unseen data exposes memorization and measures real-world readiness.',
    misconception:
      'Evaluating on training rows rewards memorization rather than generalization.',
    suggestedLessonId: 'what-is-testing',
  },
  {
    id: 'tt-2',
    topic: 'Training and Testing',
    prompt:
      'A model scores 99% on its training set but only 62% on unseen test examples. What happened?',
    options: [
      {
        id: 'a',
        text: 'Overfitting: it memorized training noise instead of general patterns.',
      },
      { id: 'b', text: 'It achieved ideal generalization.' },
      { id: 'c', text: 'The test split had too few labels.' },
    ],
    correctOptionId: 'a',
    explanation:
      'A wide gap between high training score and low test score is the hallmark of overfitting.',
    misconception:
      'High training accuracy alone never proves a model works well on fresh inputs.',
    suggestedLessonId: 'what-is-overfitting',
  },
  {
    id: 'tt-3',
    topic: 'Training and Testing',
    prompt:
      'In Train Your First Classifier, why is held-out test accuracy marked "N/A" when you turn the split off or use too few examples?',
    options: [
      {
        id: 'a',
        text: 'Because reporting fake or training-leaked test accuracy would be dishonest.',
      },
      { id: 'b', text: 'Because browsers cannot divide two integers.' },
      { id: 'c', text: 'Because logistic regression has no accuracy metric.' },
    ],
    correctOptionId: 'a',
    explanation:
      'Honest evaluation requires an independent test split with enough balanced examples from both classes.',
    misconception:
      'Re-testing on training rows is not test accuracy—it is training accuracy.',
    suggestedLessonId: 'what-is-testing',
  },

  // 9. Model Limitations (3)
  {
    id: 'lim-1',
    topic: 'Model Limitations',
    prompt:
      'You draw a non-digit scribble and the MNIST model assigns 85% to digit "8". Why?',
    options: [
      {
        id: 'a',
        text: 'Softmax distributes 100% across the 10 digit options because there is no "not a digit" class.',
      },
      { id: 'b', text: 'The model secretly retrained itself to recognise scribbles.' },
      { id: 'c', text: 'The scribble must actually be a neat number 8.' },
    ],
    correctOptionId: 'a',
    explanation:
      'Closed-set classifiers must pick one of their fixed output classes even on out-of-distribution inputs.',
    misconception:
      'A high softmax confidence does not verify that an input belongs to the domain at all.',
    suggestedLessonId: 'why-predictions-wrong',
  },
  {
    id: 'lim-2',
    topic: 'Model Limitations',
    prompt:
      'If 99% of messages are normal and 1% are rare alerts, why is 99% accuracy misleading?',
    options: [
      {
        id: 'a',
        text: 'Always predicting "normal" gets 99% accuracy while missing 100% of rare alerts.',
      },
      { id: 'b', text: 'Because 99% accuracy always means overfitting.' },
      { id: 'c', text: 'Because accuracy cannot be measured on text data.' },
    ],
    correctOptionId: 'a',
    explanation:
      'Class imbalance hides complete failure on minority classes unless you also inspect Precision, Recall, and Confusion Matrices.',
    misconception:
      'High accuracy on an imbalanced dataset does not mean the minority class is detected.',
    suggestedLessonId: 'what-is-accuracy',
  },
  {
    id: 'lim-3',
    topic: 'Model Limitations',
    prompt:
      'What happens when you mislabel 4 fruits in the Train Model lab and retrain?',
    options: [
      {
        id: 'a',
        text: 'The decision boundary shifts off course because gradient descent faithfully fits the wrong labels.',
      },
      {
        id: 'b',
        text: 'The model automatically knows which labels humans got wrong and ignores them.',
      },
      { id: 'c', text: 'Test accuracy rises to 100% automatically.' },
    ],
    correctOptionId: 'a',
    explanation:
      '"Garbage in, garbage out": models trust the labels you provide and learn errors right alongside valid signals.',
    misconception:
      'A learning algorithm has no built-in truth sensor to override mislabeled training data.',
    suggestedLessonId: 'why-predictions-wrong',
  },
];
