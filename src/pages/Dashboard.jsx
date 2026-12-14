import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Package, AlertCircle, XCircle, ArrowDownCircle, ArrowUpCircle, Tag, Activity, FileText, FileSpreadsheet, ClipboardList, ArrowRight, TrendingUp, TrendingDown, Wrench, CalendarDays, ChevronDown } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { t } from '../utils/translator';
import api from '../utils/api';

const cardPeriods = { today: 'Today', yesterday: 'Yesterday', all: 'All' };

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalItems: 0,
    lowStock: 0,
    outOfStock: 0,
    totalQtyIn: 0,
    totalQtyOut: 0,
    goodStock: 0
  });
  
  const [recentStockIn, setRecentStockIn] = useState(null);
  const [recentStockOut, setRecentStockOut] = useState(null);
  const [barChartData, setBarChartData] = useState([]);
  const [pieChartData, setPieChartData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cardPeriod, setCardPeriod] = useState('today');
  const [filteredCards, setFilteredCards] = useState(null);
  const [cardRetry, setCardRetry] = useState(0);

  useEffect(() => {
    if (cardPeriod === 'all') return;

    const controller = new AbortController();
    api.currentStock.getDashboardCards(cardPeriod, controller.signal).then(data => {
      if (!controller.signal.aborted) setFilteredCards({ data });
    }).catch(() => {
      if (!controller.signal.aborted) setFilteredCards({ error: true });
    });
    return () => controller.abort();
  }, [cardPeriod, cardRetry]);

  useEffect(() => {
    let active = true;

    api.currentStock.getDashboardStats().then(stats => {
      if (!active) return;
      setStats(stats);
      setBarChartData(stats.chartData || []);
      setPieChartData(Object.entries(stats.categoriesCount || {}).map(([name, value]) => ({ name, value })));
    }).catch(error => {
      console.error('Failed to fetch dashboard data:', error);
    }).finally(() => {
      if (active) setLoading(false);
    });

    const loadRecent = (request, setEntries) => {
      request.then(data => {
        if (!active) return;
        setEntries((data.records || []).map(item => ({
          itemCode: item.itemCode, itemName: item.itemName, quantity: item.quantity
        })));
      }).catch(error => {
        console.error('Failed to fetch recent movements:', error);
        if (active) setEntries([]);
      });
    };
    loadRecent(api.stockIn.getAllPaginated({ page: 1, limit: 10 }), setRecentStockIn);
    loadRecent(api.stockOut.getAllPaginated({ page: 1, limit: 10 }), setRecentStockOut);

    return () => { active = false; };
  }, []);

  const cardData = cardPeriod === 'all' ? stats : filteredCards?.data;
  const movementDay = barChartData.find(day => day.date === cardData?.movementDate);
  const movementPeriod = t(cardPeriod === 'all' ? 'All time' : cardPeriods[cardPeriod]);
  const statCards = [
    { label: t('Total Items'), value: cardData?.totalItems, icon: Package, color: '#3b82f6', badgeText: t('Active'), badgeType: 'success', link: '/item-master', state: {} },
    { label: t('Low Stock'), value: cardData?.lowStock, icon: AlertTriangle, color: '#f59e0b', badgeText: t('Warning'), badgeType: 'warning', link: '/alerts', state: { selectedStatus: 'LOW STOCK' } },
    { label: t('Out of Stock'), value: cardData?.outOfStock, icon: XCircle, color: '#ef4444', badgeText: t('Critical'), badgeType: 'danger', link: '/alerts', state: { selectedStatus: 'OUT OF STOCK' } },
    { label: t('Items IN'), value: movementDay?.In ?? cardData?.totalQtyIn, icon: ArrowDownCircle, color: '#10b981', badgeText: movementPeriod, badgeType: 'success', link: '/stock-in', state: {} },
    { label: t('Items OUT'), value: movementDay?.Out ?? cardData?.totalQtyOut, icon: ArrowUpCircle, color: '#8b5cf6', badgeText: movementPeriod, badgeType: 'success', link: '/stock-out', state: {} }
  ];

  return (
    <div className="store-page dashboard-page" style={{ padding: '0 2rem 2rem 2rem', fontFamily: 'var(--font-sans)', minHeight: '100%', backgroundColor: 'var(--slate-50)' }}>
      
      {/* Header Section */}
      <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '2.2rem', fontWeight: 'bold', color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)' }}>
            {t('Welcome to')} <span style={{ color: 'var(--primary-text)' }}>{t('Dashboard')}</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem', fontSize: '1.05rem', fontFamily: 'var(--font-sans)' }}>
            {t('Hello Admin, here is your system overview.')}
          </p>
        </div>
        <div className="dashboard-card-period-control no-print">
          <CalendarDays className="dashboard-card-period-icon" size={30} aria-hidden="true" />
          <select className="form-input dashboard-card-period" aria-label={t('Summary card period')} value={cardPeriod}
            onChange={event => { setFilteredCards(null); setCardPeriod(event.target.value); }}>
            {Object.entries(cardPeriods).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
          <ChevronDown className="dashboard-card-period-chevron" size={16} aria-hidden="true" />
        </div>
      </div>
      
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '50vh', gap: '1rem', color: 'var(--slate-500)' }}>
          <div style={{
            width: '50px', height: '50px', borderRadius: '50%',
            border: '4px solid var(--slate-200)', borderTopColor: 'var(--primary-color)',
            animation: 'spin 1s linear infinite'
          }}></div>
          <p style={{ fontWeight: '600', fontSize: '1.1rem', letterSpacing: '0.5px' }}>Loading Dashboard Data...</p>
        </div>
      ) : (
        <>
          {/* Stats Grid */}
      {filteredCards?.error && (
        <div className="dashboard-card-error" role="alert">
          <span>{t('Could not load summary cards.')}</span>
          <button type="button" className="btn btn-secondary" onClick={() => {
            setFilteredCards(null);
            setCardRetry(previous => previous + 1);
          }}>{t('Retry')}</button>
        </div>
      )}
      <div className="dashboard-summary-cards" aria-busy={cardPeriod !== 'all' && !filteredCards}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Link to={stat.link} state={stat.state} key={index} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="hover-card" style={{
                backgroundColor: 'var(--surface-bg)',
              borderRadius: '16px',
              padding: '1.5rem',
              boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              border: '1px solid var(--divider)',
            }}>
              {/* Left Side: Label, Number, Badge */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <p style={{ color: 'var(--slate-500)', fontSize: '0.9rem', fontWeight: '500', margin: 0 }}>{stat.label}</p>
                <h3 style={{ color: 'var(--slate-900)', fontSize: '2.2rem', fontWeight: 'bold', margin: 0, lineHeight: '1' }}>{stat.value ?? '—'}</h3>
                
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  backgroundColor: `var(--${stat.badgeType}-bg)`,
                  color: `var(--${stat.badgeType}-text)`,
                  padding: '0.25rem 0.5rem',
                  borderRadius: '20px',
                  fontSize: '0.75rem',
                  fontWeight: 'bold',
                  width: 'fit-content',
                  marginTop: '0.25rem'
                }}>
                  {stat.badgeType === 'success' ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  {stat.badgeText}
                </div>
              </div>

              {/* Right Side: Icon */}
              <div style={{ 
                backgroundColor: stat.color, 
                color: '#fff',
                width: '64px', height: '64px', 
                borderRadius: '16px', 
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: `0 4px 10px ${stat.color}40`
              }}>
                <Icon size={28} />
              </div>
            </div>
            </Link>
          );
        })}
      </div>

      {/* Quick Links */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--slate-900)', marginBottom: '1rem' }}>{t('Quick Actions')}</h2>
        <div className="quick-links" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem' }}>
          
          <Link to="/item-master" state={{ openAddModal: true }} style={{ textDecoration: 'none' }}>
            <div className="hover-card" style={{ backgroundColor: 'var(--surface-bg)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--divider)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', transition: 'all 0.2s', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ backgroundColor: 'var(--violet-bg)', color: 'var(--violet-text)', padding: '0.75rem', borderRadius: '10px' }}><Package size={24} /></div>
                <div>
                  <h4 style={{ margin: 0, color: 'var(--slate-900)', fontWeight: 'bold', fontSize: '1.1rem' }}>{t('Add New Item')}</h4>
                  <p style={{ margin: 0, color: 'var(--slate-500)', fontSize: '0.85rem', marginTop: '0.2rem' }}>{t('Create new master item')}</p>
                </div>
              </div>
              <ArrowRight color='var(--slate-300)' />
            </div>
          </Link>
          <Link to="/stock-in" state={{ openAddModal: true }} style={{ textDecoration: 'none' }}>
            <div className="hover-card" style={{ backgroundColor: 'var(--surface-bg)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--divider)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', transition: 'all 0.2s', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-text)', padding: '0.75rem', borderRadius: '10px' }}><ArrowDownCircle size={24} /></div>
                <div>
                  <h4 style={{ margin: 0, color: 'var(--slate-900)', fontWeight: 'bold', fontSize: '1.1rem' }}>{t('Add Stock In')}</h4>
                  <p style={{ margin: 0, color: 'var(--slate-500)', fontSize: '0.85rem', marginTop: '0.2rem' }}>{t('Record incoming items')}</p>
                </div>
              </div>
              <ArrowRight color='var(--slate-300)' />
            </div>
          </Link>

          <Link to="/stock-out" state={{ openAddModal: true }} style={{ textDecoration: 'none' }}>
            <div className="hover-card" style={{ backgroundColor: 'var(--surface-bg)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--divider)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', transition: 'all 0.2s', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger-text)', padding: '0.75rem', borderRadius: '10px' }}><ArrowUpCircle size={24} /></div>
                <div>
                  <h4 style={{ margin: 0, color: 'var(--slate-900)', fontWeight: 'bold', fontSize: '1.1rem' }}>{t('Add Dispatch')}</h4>
                  <p style={{ margin: 0, color: 'var(--slate-500)', fontSize: '0.85rem', marginTop: '0.2rem' }}>{t('Dispatch inventory')}</p>
                </div>
              </div>
              <ArrowRight color='var(--slate-300)' />
            </div>
          </Link>

          <Link to="/tools" state={{ openAddModal: true }} style={{ textDecoration: 'none' }}>
            <div className="hover-card" style={{ backgroundColor: 'var(--surface-bg)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--divider)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', transition: 'all 0.2s', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ backgroundColor: 'var(--warning-bg)', color: 'var(--warning-text)', padding: '0.75rem', borderRadius: '10px' }}><Wrench size={24} /></div>
                <div>
                  <h4 style={{ margin: 0, color: 'var(--slate-900)', fontWeight: 'bold', fontSize: '1.1rem' }}>{t('Add Tool')}</h4>
                  <p style={{ margin: 0, color: 'var(--slate-500)', fontSize: '0.85rem', marginTop: '0.2rem' }}>{t('Record new tool')}</p>
                </div>
              </div>
              <ArrowRight color='var(--slate-300)' />
            </div>
          </Link>

          <Link to="/requisition" style={{ textDecoration: 'none' }}>
            <div className="hover-card" style={{ backgroundColor: 'var(--surface-bg)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--divider)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', transition: 'all 0.2s', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ backgroundColor: 'var(--info-bg)', color: 'var(--info-text)', padding: '0.75rem', borderRadius: '10px' }}><ClipboardList size={24} /></div>
                <div>
                  <h4 style={{ margin: 0, color: 'var(--slate-900)', fontWeight: 'bold', fontSize: '1.1rem' }}>{t('Add Requisition')}</h4>
                  <p style={{ margin: 0, color: 'var(--slate-500)', fontSize: '0.85rem', marginTop: '0.2rem' }}>{t('Create material requisition')}</p>
                </div>
              </div>
              <ArrowRight color='var(--slate-300)' />
            </div>
          </Link>

        </div>
      </div>

      {/* Charts Section */}
      <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        
        {/* Bar Chart: Last 7 Days Stock In vs Out */}
        <div className="chart-panel" style={{ flex: '1 1 min(400px, 100%)', backgroundColor: 'var(--surface-bg)', padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--divider)', boxShadow: '0 4px 20px -2px rgba(0,0,0,0.05)' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 'bold', color: 'var(--slate-800)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Activity size={20} color="#3b82f6" /> {t('Last 7 Days (Stock In vs Out)')}
          </h2>
          <div style={{ width: '100%', height: '320px' }}>
            <ResponsiveContainer>
              <BarChart data={barChartData} margin={{ top: 15, right: 10, left: -20, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.9}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.4}/>
                  </linearGradient>
                  <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.9}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0.4}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--divider)" />
                <XAxis dataKey="displayDate" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--text-secondary)', fontWeight: 500 }} dy={10} minTickGap={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--text-secondary)', fontWeight: 500 }} />
                <Tooltip 
                  cursor={{ fill: 'rgba(241,245,249,0.1)' }} 
                  contentStyle={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', fontWeight: 'bold' }} 
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ paddingTop: '15px', fontWeight: 600, fontSize: '0.9rem' }}
                  formatter={value => <span style={{ color: 'var(--text-secondary)' }}>{value}</span>}
                />
                <Bar dataKey="In" name={t('Stock In')} fill="url(#colorIn)" radius={[6, 6, 0, 0]} maxBarSize={35} />
                <Bar dataKey="Out" name={t('Stock Out')} fill="url(#colorOut)" radius={[6, 6, 0, 0]} maxBarSize={35} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart: Items per Category */}
        <div className="chart-panel" style={{ flex: '1 1 min(400px, 100%)', backgroundColor: 'var(--surface-bg)', padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--divider)', boxShadow: '0 4px 20px -2px rgba(0,0,0,0.05)' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 'bold', color: 'var(--slate-800)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Tag size={20} color="#8b5cf6" /> {t('Items per Category')}
          </h2>
          <div style={{ width: '100%', height: '320px' }}>
            <ResponsiveContainer>
              <PieChart>
                <defs>
                  <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="4" stdDeviation="5" floodOpacity="0.15" />
                  </filter>
                </defs>
                <Pie
                  data={pieChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={75}
                  outerRadius={105}
                  paddingAngle={6}
                  dataKey="value"
                  nameKey="name"
                  stroke="none"
                  style={{ filter: 'url(#shadow)' }}
                >
                  {pieChartData.map((entry, index) => {
                    const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#6366f1'];
                    return <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />;
                  })}
                </Pie>
                <Tooltip 
                  formatter={(value) => [value, t('Items')]}
                  contentStyle={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', fontWeight: 'bold' }} 
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
                <Legend 
                  iconType="circle" 
                  layout="horizontal" 
                  verticalAlign="bottom" 
                  align="center" 
                  wrapperStyle={{ fontWeight: 600, fontSize: '0.9rem', paddingTop: '10px', color: 'var(--text-secondary)' }}
                  formatter={(value, entry) => <span style={{ color: 'var(--text-secondary)' }}>{value} ({entry.payload.value})</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activity Section */}
      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
        
        {/* Recent Stock In Card */}
        <div className="recent-panel" style={{ flex: '1 1 calc(50% - 0.75rem)', minWidth: '300px', backgroundColor: 'var(--surface-bg)', borderRadius: '16px', padding: '1.5rem', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ArrowDownCircle size={20} color="#10b981" /> {t('Recent Stock IN')}
            </h2>
            <Link to="/stock-in" style={{ fontSize: '0.85rem', color: 'var(--primary-text)', textDecoration: 'none', fontWeight: '600' }}>View All &rarr;</Link>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ textAlign: 'left', padding: '0.5rem 0 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: '600', width: '25%' }}>CODE</th>
                  <th style={{ textAlign: 'left', padding: '0.5rem 0 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: '600' }}>ITEM</th>
                  <th style={{ textAlign: 'right', padding: '0.5rem 0 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: '600', width: '20%' }}>QTY</th>
                </tr>
              </thead>
              <tbody>
                {recentStockIn?.length > 0 ? recentStockIn.map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--slate-100)' }}>
                    <td style={{ padding: '0.85rem 0', fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: '600' }}>{item.itemCode}</td>
                    <td style={{ padding: '0.85rem 0', fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: '500' }}>{item.itemName}</td>
                    <td style={{ padding: '0.85rem 0', fontSize: '0.85rem', color: 'var(--success-text)', fontWeight: 'bold', textAlign: 'right' }}>+{item.quantity}</td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="3" style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{recentStockIn === null ? t('Loading recent entries…') : 'No recent entries found.'}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Stock Out Card */}
        <div className="recent-panel" style={{ flex: '1 1 calc(50% - 0.75rem)', minWidth: '300px', backgroundColor: 'var(--surface-bg)', borderRadius: '16px', padding: '1.5rem', border: '1px solid var(--border-color)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ArrowUpCircle size={20} color="#ef4444" /> {t('Recent Stock OUT')}
            </h2>
            <Link to="/stock-out" style={{ fontSize: '0.85rem', color: 'var(--primary-text)', textDecoration: 'none', fontWeight: '600' }}>View All &rarr;</Link>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ textAlign: 'left', padding: '0.5rem 0 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: '600', width: '25%' }}>CODE</th>
                  <th style={{ textAlign: 'left', padding: '0.5rem 0 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: '600' }}>ITEM</th>
                  <th style={{ textAlign: 'right', padding: '0.5rem 0 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: '600', width: '20%' }}>QTY</th>
                </tr>
              </thead>
              <tbody>
                {recentStockOut?.length > 0 ? recentStockOut.map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--slate-100)' }}>
                    <td style={{ padding: '0.85rem 0', fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: '600' }}>{item.itemCode}</td>
                    <td style={{ padding: '0.85rem 0', fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: '500' }}>{item.itemName}</td>
                    <td style={{ padding: '0.85rem 0', fontSize: '0.85rem', color: 'var(--danger-text)', fontWeight: 'bold', textAlign: 'right' }}>-{item.quantity}</td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="3" style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{recentStockOut === null ? t('Loading recent entries…') : 'No recent entries found.'}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
      
      </>
      )}
    </div>
  );
};

export default Dashboard;
