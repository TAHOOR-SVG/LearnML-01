import type { QuizQuestionDraft } from "../types";

export const QUIZ_QUESTIONS: QuizQuestionDraft[] = [
  {
    id: "q1-ml-core",
    topic: "Core Concept",
    prompt:
      "How does Machine Learning differ from traditional rule-based programming?",
    options: [
      {
        id: "a",
        text: "A human manually writes every if-else condition for every edge case.",
      },
      {
        id: "b",
        text: "An algorithm learns statistical patterns from examples and labels.",
      },
      {
        id: "c",
        text: "The computer guesses randomly without inspecting any past data.",
      },
      {
        id: "d",
        text: "Hardware circuits automatically rewrite themselves without software.",
      },
    ],
    correctOptionId: "b",
    explanation:
      "In Machine Learning, algorithms analyze historical examples to infer patterns connecting features to outcomes instead of relying on hard-coded rules.",
  },
  {
    id: "q2-features-labels",
    topic: "Data Anatomy",
    prompt:
      'In a spam classifier trained on past messages, what are the "features" and what is the "label"?',
    options: [
      {
        id: "a",
        text: "Features are the measurable clues (like word frequencies); the label is the Spam/Not-Spam answer.",
      },
      {
        id: "b",
        text: "Features are the final predictions; labels are the computer hardware specs.",
      },
      {
        id: "c",
        text: "Both features and labels refer exclusively to the test set accuracy.",
      },
      {
        id: "d",
        text: "Labels are input words, while features are only used after training ends.",
      },
    ],
    correctOptionId: "a",
    explanation:
      "Features (X) represent the measurable input signals fed into the model, while the label (y) is the known target outcome used during training and evaluation.",
  },
  {
    id: "q3-overfitting",
    topic: "Model Generalization",
    prompt:
      "A model achieves 99% accuracy on its training dataset but only 64% on unseen test examples. What is happening?",
    options: [
      {
        id: "a",
        text: "The model has converged cleanly and is ready for production.",
      },
      {
        id: "b",
        text: "The test set has too many features.",
      },
      {
        id: "c",
        text: "Overfitting: the model memorized training noise instead of general patterns.",
      },
      {
        id: "d",
        text: "The dataset needs fewer training examples.",
      },
    ],
    correctOptionId: "c",
    explanation:
      "A large gap between high training performance and poor unseen test performance is the classic signature of overfitting.",
  },
  {
    id: "q4-accuracy-trap",
    topic: "Evaluation & Limits",
    prompt:
      "Why can overall accuracy alone be misleading when evaluating a model on an imbalanced dataset?",
    options: [
      {
        id: "a",
        text: "Because accuracy only applies to image recognition tasks.",
      },
      {
        id: "b",
        text: "A model can score high accuracy by always predicting the majority class while missing rare important cases.",
      },
      {
        id: "c",
        text: "Accuracy automatically deletes minority class records during testing.",
      },
      {
        id: "d",
        text: "Higher accuracy always means the model has overfitted.",
      },
    ],
    correctOptionId: "b",
    explanation:
      "If 98% of cases belong to one class, blindly predicting that majority class yields 98% accuracy while failing completely on the crucial 2% minority.",
  },
];
for (const [topic, prompt, a, b, c, key, explanation] of [
  [
    "Digits",
    "What reaches the digit classifier?",
    "A filename",
    "A grid of 784 intensities",
    "A saved label",
    "b",
    "Each picture is cropped, centred and resized to 28 × 28 pixels.",
  ],
  [
    "Spam",
    "What if every word is outside the vocabulary?",
    "LearnML asks for known words",
    "The model learns them immediately",
    "The message must be safe",
    "a",
    "This filter has no evidence from those words.",
  ],
  [
    "Movies",
    "What does a 100% movie match mean?",
    "You will love it",
    "Most viewers gave it five stars",
    "The genre vectors point in the same direction",
    "c",
    "Cosine similarity measures alignment, not personal satisfaction.",
  ],
  [
    "Playground",
    "With K = 3, two neighbours are blue and one red. Which label wins?",
    "Blue",
    "Red",
    "Neither",
    "a",
    "Two of the three closest points vote for blue.",
  ],
  [
    "Testing",
    "Why keep test examples separate?",
    "To improve the training score",
    "To check performance on unseen data",
    "To shrink all images",
    "b",
    "A model can memorise training examples. New cases give a better test.",
  ],
  [
    "Limits",
    "A scribble gets a high digit score. What happened?",
    "The writer intended that digit",
    "The model retrained itself",
    "It had only ten digit options",
    "c",
    "The classifier has no separate scribble category.",
  ],
])
  QUIZ_QUESTIONS.push({
    id: topic,
    topic,
    prompt,
    options: [a, b, c].map((text, i) => ({ id: "abc"[i], text })),
    correctOptionId: key,
    explanation,
  });
