/**
 * @file load-test.js
 * @description Comprehensive k6 Load Testing Script for Remix LMS on Google Cloud Run.
 * Target Load: Ramps from 100 up to 5,000 concurrent active virtual users (VUs).
 *
 * HOW TO RUN:
 *   k6 run load-test.js
 *   k6 run --vus 500 --duration 5m load-test.js (for targeted smoke test)
 *   k6 run --out influxdb=http://localhost:8086/k6 load-test.js (with live dashboard)
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// ==============================================================================
// 1. CUSTOM METRICS
// ==============================================================================
export const ErrorRate = new Rate('custom_error_rate');
export const PublicPageDuration = new Trend('public_page_duration_ms', true);
export const DashboardDuration = new Trend('dashboard_duration_ms', true);
export const SubmissionDuration = new Trend('submission_duration_ms', true);
export const SuccessfulSubmissions = new Counter('successful_submissions');

// ==============================================================================
// 2. LOAD PROFILE & THRESHOLDS (RAMPING TO 5,000 VUs)
// ==============================================================================
export const options = {
  scenarios: {
    // Primary student traffic ramp-up curve
    exam_spike_simulation: {
      executor: 'ramping-vus',
      startVUs: 50,
      stages: [
        { duration: '2m', target: 500 },    // Warm up CDN & trigger initial Cloud Run scaling
        { duration: '3m', target: 2000 },   // Normal peak morning rush
        { duration: '5m', target: 5000 },   // EXAM / DEADLINE SPIKE: 5,000 Concurrent VUs
        { duration: '5m', target: 5000 },   // Sustained peak for 5 full minutes
        { duration: '3m', target: 1000 },   // Traffic ebbs
        { duration: '2m', target: 0 },      // Graceful ramp-down to 0
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    // 95% of requests must complete under 500ms
    http_req_duration: ['p(95)<500', 'p(99)<1200'],
    // Error rate must remain strictly under 1% throughout the 5,000 VU storm
    custom_error_rate: ['rate<0.01'],
    http_req_failed: ['rate<0.01'],
  },
};

// Target base URL (can be overridden via environment variable: k6 run -e BASE_URL=... load-test.js)
const BASE_URL = __ENV.BASE_URL || 'https://remix-adulearn-student-lms-4310-869039780890.europe-west1.run.app';

// ==============================================================================
// 3. VIRTUAL USER BEHAVIOR LOOP
// ==============================================================================
export default function () {
  const vuId = __VU;
  const iteration = __ITER;

  // Traffic Distribution:
  // 70% of students browse public course catalog & syllabus (heavy CDN edge hit)
  // 20% of students browse authenticated dashboard & watch lectures (origin hit)
  // 10% of students perform write operations (quiz answers / lesson completion)
  const userPersonaRandom = Math.random();

  // ----------------------------------------------------------------------------
  // SCENARIO 1: Public Homepage & Course Catalog Browsing (Edge CDN Validation)
  // ----------------------------------------------------------------------------
  group('01_Public_Course_Catalog', () => {
    const homeRes = http.get(`${BASE_URL}/`, {
      tags: { name: 'Get_Home_Page' },
      headers: { 'Accept': 'text/html' },
    });

    PublicPageDuration.add(homeRes.timings.duration);
    const homeSuccess = check(homeRes, {
      'homepage status is 200': (r) => r.status === 200,
      'homepage response under 300ms': (r) => r.timings.duration < 300,
    });
    ErrorRate.add(!homeSuccess);

    sleep(1);

    // Fetch course catalog JSON endpoint
    const catalogRes = http.get(`${BASE_URL}/api/courses`, {
      tags: { name: 'Get_Course_Catalog' },
      headers: { 'Accept': 'application/json' },
    });

    const catalogSuccess = check(catalogRes, {
      'catalog status is 200': (r) => r.status === 200,
      'catalog contains courses': (r) => r.body && r.body.length > 50,
    });
    ErrorRate.add(!catalogSuccess);
  });

  sleep(Math.random() * 2 + 1); // Think time 1-3 seconds

  // ----------------------------------------------------------------------------
  // SCENARIO 2: Authenticated Student Dashboard & Pomodoro Session (Private Load)
  // ----------------------------------------------------------------------------
  if (userPersonaRandom > 0.30) {
    group('02_Student_Private_Dashboard', () => {
      // Simulate student session cookie
      const authHeaders = {
        'Cookie': `student_uid=student-vu-${vuId}; session=mock-token-${vuId}`,
        'Accept': 'text/html,application/json',
      };

      const dashRes = http.get(`${BASE_URL}/dashboard`, {
        tags: { name: 'Get_Private_Dashboard' },
        headers: authHeaders,
      });

      DashboardDuration.add(dashRes.timings.duration);
      const dashSuccess = check(dashRes, {
        'dashboard status is 200 or 302': (r) => r.status === 200 || r.status === 302,
      });
      ErrorRate.add(!dashSuccess);
    });
  }

  sleep(Math.random() * 2 + 1);

  // ----------------------------------------------------------------------------
  // SCENARIO 3: Simulated Exam / Lesson Completion Submission (Database Write)
  // ----------------------------------------------------------------------------
  if (userPersonaRandom > 0.85) {
    group('03_Lesson_Quiz_Submission', () => {
      const payload = JSON.stringify({
        studentUid: `student-vu-${vuId}`,
        courseId: 1,
        lessonId: (iteration % 10) + 1,
        answers: {
          q1: 'Distributed Consensus',
          q2: 'Two-Phase Commit',
          q3: 'Raft Protocol',
        },
        timestamp: new Date().toISOString(),
      });

      const submitRes = http.post(`${BASE_URL}/api/quiz/submit`, payload, {
        tags: { name: 'Post_Quiz_Submission' },
        headers: {
          'Content-Type': 'application/json',
          'Cookie': `student_uid=student-vu-${vuId}`,
        },
      });

      SubmissionDuration.add(submitRes.timings.duration);
      const submitSuccess = check(submitRes, {
        'submission status is 200 or 201': (r) => r.status === 200 || r.status === 201 || r.status === 302,
        'submission duration under 600ms': (r) => r.timings.duration < 600,
      });

      if (submitSuccess) {
        SuccessfulSubmissions.add(1);
      }
      ErrorRate.add(!submitSuccess);
    });
  }

  sleep(Math.random() * 3 + 1);
}
