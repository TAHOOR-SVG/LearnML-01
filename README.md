# LearnML · How machines learn
Mulla Tahoor Irfan • InAmigos Foundation student assignment 02

## Open the demo
Download LearnML-Workshop.html and open it in Chrome or Edge. Google Drive preview may only display the file metadata. Predictions run in your browser. No account, cloud credentials or Python required. Choose Start the first activity. Draw a single digit or click Try a sample. Compare the prize and study messages. Mix two films. In Playground, save a prediction and add examples near the white test point.

## Development
Use Node 22.12+ or 24 and npm. Run npm ci, npm run dev. Run npm test, npm run lint, npm run build. Deploy the contents of dist at the hosting root. The _redirects file handles client-side routes on Netlify. To rebuild the standalone HTML after the production build, run python offline.py from the project root on Linux or macOS. It writes LearnML-Workshop.html in the parent directory. The standalone version uses hash routes.

## Models
The production app uses src/models/live.ts and the JSON files in public/models. To retrain from the original public sources use Python with numpy, threadpoolctl and scikit-learn. Run python training/train.py from this folder, then rebuild. This requires internet access. Training is capped at 17 epochs and may issue a convergence warning. The shipped model is an MLP, not a CNN. Re-training results may vary across library versions.
- MNIST via Keras, LeCun, Cortes & Burges. 60,000 training images, 10,000 test images. Two dense ReLU hidden layers of 96 and 48 neurons. 97.51% accuracy on the original test set. Drawings are cropped to fit 20 pixels and centred by ink mass. Browser drawings can differ from MNIST. Softmax scores are rounded, not guarantees.
- Almeida & Hidalgo, UCI SMS Spam Collection, https://doi.org/10.24432/C5CC84 . ASCII word tokenisation, deduplication and removal of empty messages, stratified split with seed 42. TF-IDF and multinomial Naive Bayes trained on 4,103 examples. 98.34% accuracy on 1,026 held-out messages. This is an educational demo, not a scam checker. Inspect How it works for more metrics and confusion matrices.
- MovieLens latest-small, GroupLens, Harper & Konstan 2015, https://doi.org/10.1145/2827872 . 9,708 titles with genres. Genre cosine similarity and rating count tie-breaks. No accuracy claim. MovieLens-derived files remain under the research-use terms in public/models/MovieLens.txt. No commercial use without permission.
- Playground uses exact Euclidean KNN for the test query, and a 100 by 100 sampled grid to visualise the boundary. With equal distances earlier points are considered first. Saved comparisons last until leaving the playground. Quiz attempts and the current training set use local storage.

## Workshop flow
Visitors start with a drawing pad and an optional sample. The learning path moves through handwriting, SMS, movies, the nearest-neighbour playground and a 10-question quiz. Progress counts interactions instead of page visits. Reset clears the workshop checkmarks only. The interface is light throughout.

## Publishing
Push the extracted repository contents to GitHub. For a Netlify site connected to the repository, build with npm run build and publish dist. Use Node 22.12 or newer. No API keys or private data are required. The included compiled model files are needed at runtime. Keep the dataset terms with the repository.
