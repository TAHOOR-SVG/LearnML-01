/**
 * Pure mobile navigation & layout rules for Learnbit.
 * Tested directly via node:test without DOM dependencies.
 */

export interface MobileHeaderMeta {
  mode: 'brand' | 'internal';
  title: string;
  backTo: string;
  showAskButton: boolean;
}

export function normalizePath(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return clean || '/';
}

export function isLessonReaderPath(pathname: string): boolean {
  const p = normalizePath(pathname);
  if (!p.startsWith('/learn/')) return false;
  const sub = p.slice('/learn/'.length);
  if (!sub) return false;
  const reserved = new Set(['glossary', 'bookmarks', 'notes', 'revision']);
  const firstSegment = sub.split('/')[0];
  return !reserved.has(firstSegment);
}

export function isPythonWorkspacePath(pathname: string): boolean {
  const p = normalizePath(pathname);
  return (
    p === '/build/python' ||
    p === '/build/notebook' ||
    p.startsWith('/build/projects/')
  );
}

export function isFormalExamPath(pathname: string): boolean {
  const p = normalizePath(pathname);
  return p.startsWith('/certificates/final-exam');
}

/**
 * Screens that render their own sticky bottom action bar or fullscreen mobile
 * workspace and must NOT show the global MobileBottomNav simultaneously.
 */
export function isFocusedMobileScreen(pathname: string): boolean {
  const p = normalizePath(pathname);
  if (isLessonReaderPath(p)) return true;
  if (isPythonWorkspacePath(p)) return true;
  if (isFormalExamPath(p)) return true;
  if (p.startsWith('/studio/workspace')) return true;
  if (p.startsWith('/visualise/') && p !== '/visualise') return true;
  return false;
}

export function shouldShowMobileBottomNav(
  pathname: string,
  isAuthenticated: boolean,
  fullscreenOverlayActive: boolean,
): boolean {
  if (!isAuthenticated) return false;
  if (fullscreenOverlayActive) return false;
  if (isFocusedMobileScreen(pathname)) return false;
  return true;
}

export function getTimeAwareGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getMobileHeaderMeta(
  pathname: string,
  isAuthenticated: boolean,
): MobileHeaderMeta {
  const p = normalizePath(pathname);

  if (p === '/') {
    return { mode: 'brand', title: 'Learnbit', backTo: '/', showAskButton: false };
  }

  // Public & auth routes
  if (p === '/about') {
    return { mode: 'internal', title: 'About Learnbit', backTo: '/', showAskButton: false };
  }
  if (p === '/login') {
    return { mode: 'internal', title: 'Sign In', backTo: '/', showAskButton: false };
  }
  if (p === '/signup') {
    return { mode: 'internal', title: 'Create Account', backTo: '/', showAskButton: false };
  }
  if (p === '/forgot-password') {
    return { mode: 'internal', title: 'Reset Password', backTo: '/login', showAskButton: false };
  }
  if (p === '/verify-email') {
    return { mode: 'internal', title: 'Verify Email', backTo: '/login', showAskButton: false };
  }
  if (p === '/reset-password') {
    return { mode: 'internal', title: 'New Password', backTo: '/login', showAskButton: false };
  }
  if (p === '/payments') {
    return { mode: 'internal', title: 'My Payments', backTo: '/profile', showAskButton: false };
  }
  if (p === '/contact' || p === '/refunds') {
    return { mode: 'internal', title: p === '/contact' ? 'Contact Us' : 'Refund Policy',
      backTo: isAuthenticated ? '/profile' : '/', showAskButton: false };
  }
  if (p === '/privacy') {
    return {
      mode: 'internal',
      title: 'Privacy Policy',
      backTo: isAuthenticated ? '/profile' : '/',
      showAskButton: false,
    };
  }
  if (p === '/terms') {
    return {
      mode: 'internal',
      title: 'Terms & Conditions',
      backTo: isAuthenticated ? '/profile' : '/',
      showAskButton: false,
    };
  }

  // Academy & learning routes
  if (p === '/learn') {
    return { mode: 'internal', title: 'Learnbit Academy', backTo: '/', showAskButton: true };
  }
  if (p === '/learn/glossary') {
    return { mode: 'internal', title: 'ML Glossary', backTo: '/learn', showAskButton: true };
  }
  if (p === '/learn/bookmarks') {
    return { mode: 'internal', title: 'Bookmarks', backTo: '/learn', showAskButton: false };
  }
  if (p === '/learn/notes') {
    return { mode: 'internal', title: 'Saved Notes', backTo: '/learn', showAskButton: false };
  }
  if (p === '/learn/revision') {
    return { mode: 'internal', title: 'Revision', backTo: '/learn', showAskButton: true };
  }
  if (isLessonReaderPath(p)) {
    return { mode: 'internal', title: 'Lesson', backTo: '/learn', showAskButton: true };
  }
  if (p === '/onboarding') {
    return { mode: 'internal', title: 'Personalise Path', backTo: '/learn', showAskButton: false };
  }

  // Explore, experiments & visualisers
  if (p === '/explore') {
    return { mode: 'internal', title: 'Explore', backTo: '/', showAskButton: true };
  }
  if (p === '/experiments') {
    return { mode: 'internal', title: 'Experiments', backTo: '/explore', showAskButton: true };
  }
  if (p === '/experiments/digit-recognition') {
    return { mode: 'internal', title: 'Digit Recognition', backTo: '/explore', showAskButton: true };
  }
  if (p === '/experiments/spam-detection') {
    return { mode: 'internal', title: 'Spam Detection', backTo: '/explore', showAskButton: true };
  }
  if (p === '/experiments/movie-recommendation') {
    return { mode: 'internal', title: 'Movie Recommender', backTo: '/explore', showAskButton: true };
  }
  if (p === '/visualise') {
    return { mode: 'internal', title: 'Algorithm Lab', backTo: '/explore', showAskButton: true };
  }
  if (p.startsWith('/visualise/')) {
    const slug = p.slice('/visualise/'.length);
    const labelMap: Record<string, string> = {
      'linear-regression': 'Linear Regression',
      'logistic-regression': 'Logistic Regression',
      knn: 'K-Nearest Neighbours',
      'decision-tree': 'Decision Tree',
      'random-forest': 'Random Forest',
      'k-means': 'K-Means Clustering',
      svm: 'Support Vector Machine',
      'naive-bayes': 'Naive Bayes',
      'gradient-descent': 'Gradient Descent',
      'neural-network': 'Neural Network',
      convolution: 'Convolution (CNN)',
      pca: 'PCA Projection',
      'reinforcement-learning': 'Reinforcement Learning',
      attention: 'Attention Mechanism',
      mathematics: 'Mathematics Lab',
    };
    return {
      mode: 'internal',
      title: labelMap[slug] || 'Algorithm Visualiser',
      backTo: '/explore',
      showAskButton: true,
    };
  }
  if (p === '/playground') {
    return { mode: 'internal', title: 'Playground', backTo: '/explore', showAskButton: true };
  }
  if (p === '/train') {
    return { mode: 'internal', title: 'Train Model', backTo: '/studio', showAskButton: true };
  }

  // Build & ML Studio
  if (p === '/studio') {
    return { mode: 'internal', title: 'Learnbit Studio', backTo: '/', showAskButton: true };
  }
  if (p === '/studio/datasets') {
    return { mode: 'internal', title: 'Sample Datasets', backTo: '/studio', showAskButton: true };
  }
  if (p === '/studio/workspace') {
    return { mode: 'internal', title: 'Learnbit Studio', backTo: '/studio', showAskButton: true };
  }
  if (p === '/studio/compare') {
    return { mode: 'internal', title: 'Compare Models', backTo: '/studio', showAskButton: true };
  }
  if (p === '/studio/predict') {
    return { mode: 'internal', title: 'Prediction Studio', backTo: '/studio', showAskButton: true };
  }
  if (p === '/studio/what-if') {
    return { mode: 'internal', title: 'What-If Simulator', backTo: '/studio', showAskButton: true };
  }
  if (p === '/studio/projects') {
    return { mode: 'internal', title: 'Saved Projects', backTo: '/studio', showAskButton: false };
  }
  if (p === '/build/python') {
    return { mode: 'internal', title: 'Learnbit Labs', backTo: '/studio', showAskButton: true };
  }
  if (p === '/build/notebook') {
    return { mode: 'internal', title: 'Notebook', backTo: '/studio', showAskButton: true };
  }
  if (p === '/build/projects') {
    return { mode: 'internal', title: 'Guided Projects', backTo: '/studio', showAskButton: true };
  }
  if (p.startsWith('/build/projects/')) {
    return { mode: 'internal', title: 'Guided Project', backTo: '/build/projects', showAskButton: true };
  }

  // Profile, progress & settings
  if (p === '/profile') {
    return { mode: 'internal', title: 'Profile', backTo: '/', showAskButton: true };
  }
  if (p === '/progress') {
    return { mode: 'internal', title: 'My Progress', backTo: '/profile', showAskButton: true };
  }
  if (p === '/settings') {
    return { mode: 'internal', title: 'Settings', backTo: '/profile', showAskButton: false };
  }
  if (p === '/history') {
    return { mode: 'internal', title: 'Activity History', backTo: '/profile', showAskButton: false };
  }
  if (p === '/quiz') {
    return { mode: 'internal', title: 'Practice Quiz', backTo: '/learn', showAskButton: true };
  }
  if (p === '/practice/interview') {
    return { mode: 'internal', title: 'Mock Interview', backTo: '/learn', showAskButton: true };
  }
  if (p === '/recap') {
    return { mode: 'internal', title: 'Recap', backTo: '/progress', showAskButton: false };
  }
  if (p === '/certificates') {
    return { mode: 'internal', title: 'Certifications', backTo: '/progress', showAskButton: false };
  }
  if (p === '/certificates/my-certificates') {
    return { mode: 'internal', title: 'My Certificates', backTo: '/certificates', showAskButton: false };
  }
  if (p.startsWith('/certificates/results/')) {
    return { mode: 'internal', title: 'Exam Result', backTo: '/certificates', showAskButton: false };
  }
  if (p.startsWith('/certificates/final-exam')) {
    return { mode: 'internal', title: 'Final Exam', backTo: '/certificates', showAskButton: false };
  }
  if (p === '/verify' || p.startsWith('/verify/')) {
    return { mode: 'internal', title: 'Learnbit Verify', backTo: '/', showAskButton: false };
  }

  return {
    mode: 'brand',
    title: 'Learnbit',
    backTo: '/',
    showAskButton: isAuthenticated,
  };
}
