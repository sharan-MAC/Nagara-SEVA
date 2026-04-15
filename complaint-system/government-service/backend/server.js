const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3007;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, './frontend')));

const DEPARTMENT_SERVICES = {
  fire:        process.env.FIRE_SERVICE_URL        || 'http://localhost:3001',
  police:      process.env.POLICE_SERVICE_URL      || 'http://localhost:3002',
  power:       process.env.POWER_SERVICE_URL       || 'http://localhost:3003',
  flood:       process.env.FLOOD_SERVICE_URL       || 'http://localhost:3004',
  hospital:    process.env.HOSPITAL_SERVICE_URL    || 'http://localhost:3005',
  agriculture: process.env.AGRICULTURE_SERVICE_URL || 'http://localhost:3006'
};

const DEPARTMENT_META = {
  fire:        { label: 'Fire Emergency',      emoji: '🔥', color: '#ef4444' },
  police:      { label: 'Police',              emoji: '👮', color: '#8b5cf6' },
  power:       { label: 'Power & Electricity', emoji: '⚡', color: '#f59e0b' },
  flood:       { label: 'Flood Management',    emoji: '🌊', color: '#06b6d4' },
  hospital:    { label: 'Hospital & Health',   emoji: '🏥', color: '#10b981' },
  agriculture: { label: 'Agriculture',         emoji: '🌾', color: '#84cc16' }
};

// Fetch complaints from a single department with timeout
async function fetchDepartmentComplaints(dept, url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${url}/complaints`, { signal: controller.signal });
    const data = await res.json();
    return data.map(c => ({
      ...c,
      department: dept,
      departmentLabel: DEPARTMENT_META[dept].label,
      departmentEmoji: DEPARTMENT_META[dept].emoji,
      departmentColor: DEPARTMENT_META[dept].color
    }));
  } catch (err) {
    console.error(`[government-service] Failed to fetch from ${dept}:`, err.message);
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

// GET /api/complaints - aggregated complaints from ALL departments
app.get('/api/complaints', async (req, res) => {
  try {
    const fetchPromises = Object.entries(DEPARTMENT_SERVICES).map(([dept, url]) =>
      fetchDepartmentComplaints(dept, url)
    );

    const results = await Promise.allSettled(fetchPromises);
    const allComplaints = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
    allComplaints.sort((a, b) => new Date(b.submittedAt || b.createdAt) - new Date(a.submittedAt || a.createdAt));

    const stats = {
      total: allComplaints.length,
      pending: allComplaints.filter(c => c.status === 'Pending').length,
      inProgress: allComplaints.filter(c => c.status === 'In Progress').length,
      completed: allComplaints.filter(c => c.status === 'Completed').length
    };

    const byDepartment = {};
    for (const dept of Object.keys(DEPARTMENT_SERVICES)) {
      const deptComplaints = allComplaints.filter(c => c.department === dept);
      byDepartment[dept] = {
        ...DEPARTMENT_META[dept],
        total: deptComplaints.length,
        pending: deptComplaints.filter(c => c.status === 'Pending').length,
        inProgress: deptComplaints.filter(c => c.status === 'In Progress').length,
        completed: deptComplaints.filter(c => c.status === 'Completed').length
      };
    }

    res.json({ complaints: allComplaints, stats, byDepartment });
  } catch (err) {
    console.error('[government-service] Aggregation error:', err);
    res.status(500).json({ error: 'Failed to aggregate data' });
  }
});

// GET /api/departments - service health check
app.get('/api/departments', async (req, res) => {
  const status = {};
  for (const [dept, url] of Object.entries(DEPARTMENT_SERVICES)) {
    try {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 3000);
      const r = await fetch(`${url}/complaints`, { signal: controller.signal });
      status[dept] = { online: r.ok, url };
    } catch {
      status[dept] = { online: false, url };
    }
  }
  res.json(status);
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, './frontend/index.html'));
});

app.listen(PORT, () => {
  console.log(`[government-service] Dashboard running on port ${PORT}`);
});
