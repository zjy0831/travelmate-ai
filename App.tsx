import React, { useState, useEffect, useCallback, createContext, useContext, useMemo } from 'react';
import { HashRouter, Routes, Route, Link, useLocation, useNavigate, useParams, Outlet, Navigate } from 'react-router-dom';
import { 
  Map, 
  Calendar, 
  Wallet, 
  Shirt, 
  Plus, 
  ChevronLeft, 
  Sparkles, 
  MoreHorizontal, 
  Camera,
  Sun,
  Share2,
  MapPin,
  CalendarRange,
  Users as UsersIcon,
  ArrowRight,
  Download,
  CheckCircle2
} from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Trip, ItineraryItem, Expense, ActivityType } from './types';
import { parseItineraryFromInput, getTravelAdvice } from './services/geminiService';

// --- Contexts ---

interface AppContextType {
  trips: Trip[];
  addTrip: (trip: Trip) => void;
  updateTrip: (trip: Trip) => void;
}

const AppContext = createContext<AppContextType>({} as AppContextType);

// Context for the specific trip being viewed
const TripContext = createContext<{ trip: Trip; updateActiveTrip: (t: Trip) => void } | null>(null);

const useTrip = () => {
  const context = useContext(TripContext);
  if (!context) throw new Error("useTrip must be used within a TripLayout");
  return context;
};

// --- Mock Data ---
const MOCK_TRIP: Trip = {
  id: '1',
  name: '成都美食之旅',
  startDate: '2023-10-01',
  endDate: '2023-10-05',
  destinations: ['成都'],
  participants: ['我', '小红', '小明'],
  coverImage: 'https://picsum.photos/seed/chengdu/800/400',
  itinerary: [
    { id: '101', day: 1, time: '10:00', location: '大熊猫繁育研究基地', description: '看花花和圆圆', type: ActivityType.SIGHTSEEING },
    { id: '102', day: 1, time: '18:00', location: '春熙路', description: '吃正宗火锅', type: ActivityType.FOOD, costEstimate: 300 },
  ],
  expenses: [
    { id: 'e1', amount: 450, currency: 'CNY', category: 'Food', payer: '小红', participants: ['我', '小红', '小明'], description: '小龙坎火锅', date: '2023-10-01' },
    { id: 'e2', amount: 120, currency: 'CNY', category: 'Transport', payer: '我', participants: ['我', '小红', '小明'], description: '机场打车', date: '2023-10-01' },
  ],
  outfits: [
    { day: 1, description: '舒适的步行装备', weatherNote: '多云 22°C' }
  ]
};

// --- Helpers ---
const getActivityTypeName = (type: ActivityType) => {
  switch (type) {
    case ActivityType.SIGHTSEEING: return '景点';
    case ActivityType.FOOD: return '美食';
    case ActivityType.TRANSPORT: return '交通';
    case ActivityType.ACCOMMODATION: return '住宿';
    default: return '其他';
  }
};

const getCategoryName = (category: string) => {
  switch (category) {
    case 'Food': return '餐饮';
    case 'Transport': return '交通';
    case 'Stay': return '住宿';
    case 'Ticket': return '门票';
    case 'Other': return '其他';
    default: return category;
  }
};

// --- Components ---

const TripTabBar = () => {
  const { trip } = useTrip();
  const location = useLocation();
  const id = trip.id;
  
  // Helper to check active state
  const isActive = (path: string) => location.pathname.includes(path);
  const baseClass = "flex flex-col items-center justify-center w-full h-full space-y-1";
  const activeClass = "text-teal-600";
  const inactiveClass = "text-gray-400 hover:text-gray-500";

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 pb-safe h-16 z-50 max-w-md mx-auto flex justify-around px-2">
      <Link to={`/trip/${id}/itinerary`} className={`${baseClass} ${isActive('itinerary') ? activeClass : inactiveClass}`}>
        <Calendar size={24} strokeWidth={isActive('itinerary') ? 2.5 : 2} />
        <span className="text-[10px] font-medium">行程</span>
      </Link>
      
      <Link to={`/trip/${id}/expenses`} className={`${baseClass} ${isActive('expenses') ? activeClass : inactiveClass}`}>
        <Wallet size={24} strokeWidth={isActive('expenses') ? 2.5 : 2} />
        <span className="text-[10px] font-medium">记账</span>
      </Link>
      
      <Link to={`/trip/${id}/ootd`} className={`${baseClass} ${isActive('ootd') ? activeClass : inactiveClass}`}>
        <Shirt size={24} strokeWidth={isActive('ootd') ? 2.5 : 2} />
        <span className="text-[10px] font-medium">穿搭</span>
      </Link>

      <Link to={`/trip/${id}/share`} className={`${baseClass} ${isActive('share') ? activeClass : inactiveClass}`}>
        <Share2 size={24} strokeWidth={isActive('share') ? 2.5 : 2} />
        <span className="text-[10px] font-medium">分享</span>
      </Link>
    </div>
  );
};

const Header = ({ title, back = false, backTo, actionIcon }: { title: string, back?: boolean, backTo?: string, actionIcon?: React.ReactNode }) => {
  const navigate = useNavigate();
  return (
    <div className="bg-white/90 backdrop-blur-md sticky top-0 z-40 px-4 h-14 flex items-center justify-between border-b border-gray-100 transition-all duration-200">
      <div className="flex items-center">
        {back && (
          <button 
            onClick={() => backTo ? navigate(backTo, { replace: true }) : navigate(-1)} 
            className="mr-3 p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <ChevronLeft size={22} className="text-gray-700" />
          </button>
        )}
        <h1 className="font-bold text-lg text-gray-800 tracking-tight">{title}</h1>
      </div>
      {actionIcon || (
        <button className="p-2 text-gray-600 hover:bg-gray-50 rounded-full">
          <MoreHorizontal size={20} />
        </button>
      )}
    </div>
  );
};

// --- Layouts ---

const TripLayout = () => {
  const { tripId } = useParams();
  const { trips, updateTrip } = useContext(AppContext);
  
  const trip = trips.find(t => t.id === tripId);
  
  if (!trip) {
    return <Navigate to="/" replace />;
  }

  return (
    <TripContext.Provider value={{ trip, updateActiveTrip: updateTrip }}>
      <div className="min-h-screen bg-gray-50">
        <Outlet />
        <div className="h-24" /> {/* Spacer for TabBar + safe area */}
        <TripTabBar />
      </div>
    </TripContext.Provider>
  );
};

// --- Pages ---

const HomePage = () => {
  const { trips } = useContext(AppContext);
  const navigate = useNavigate();

  // Simplified footprint map visualization
  const FootprintMap = () => (
    <div className="w-full aspect-[2/1] bg-teal-600 rounded-3xl mb-8 relative overflow-hidden shadow-xl group cursor-default">
      <div className="absolute inset-0 opacity-20">
         <svg viewBox="0 0 100 50" className="w-full h-full fill-white">
            <path d="M10,25 Q30,5 50,25 T90,25" fill="none" stroke="white" strokeWidth="0.5" strokeDasharray="2 2" />
            <circle cx="20" cy="30" r="1.5" />
            <circle cx="50" cy="20" r="1.5" />
            <circle cx="80" cy="35" r="1.5" />
         </svg>
      </div>
      <div className="absolute inset-0 bg-gradient-to-br from-teal-500/50 to-teal-800/50" />
      <div className="absolute bottom-4 left-6 text-white">
        <div className="text-sm font-medium opacity-90 mb-1">足迹总览</div>
        <div className="flex items-baseline gap-2">
           <span className="text-4xl font-bold tracking-tight">{trips.length}</span>
           <span className="text-sm opacity-75">次旅行</span>
        </div>
      </div>
      <div className="absolute top-4 right-6 bg-white/20 backdrop-blur-sm p-2 rounded-xl border border-white/10">
        <Map size={20} className="text-white" />
      </div>
    </div>
  );

  return (
    <div className="p-6 min-h-screen bg-white">
      <div className="flex justify-between items-center mb-6 pt-2">
        <h1 className="text-2xl font-extrabold text-gray-900">TravelMate AI</h1>
        <div className="w-8 h-8 rounded-full bg-gray-100 overflow-hidden">
            <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix" alt="User" />
        </div>
      </div>
      
      <FootprintMap />
      
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-bold text-xl text-gray-800">我的行程</h2>
        <Link to="/create" className="text-teal-600 hover:text-teal-700 hover:bg-teal-50 p-2 rounded-full transition-colors">
            <Plus size={24} />
        </Link>
      </div>

      <div className="space-y-5">
        {trips.map(trip => (
          <div 
            key={trip.id} 
            onClick={() => navigate(`/trip/${trip.id}/itinerary`)}
            className="group bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
          >
            <div className="h-40 bg-gray-200 relative overflow-hidden">
              <img src={trip.coverImage} alt={trip.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute bottom-3 left-4 text-white">
                <h3 className="font-bold text-xl mb-0.5">{trip.destinations[0]}</h3>
                <p className="text-xs opacity-90 flex items-center gap-1">
                   <CalendarRange size={12} /> {trip.startDate}
                </p>
              </div>
            </div>
            <div className="p-4 flex justify-between items-center">
               <div className="flex -space-x-2">
                  {trip.participants.slice(0, 4).map((p, i) => (
                    <div key={i} className="w-7 h-7 rounded-full bg-white border-2 border-white flex items-center justify-center text-[10px] font-bold text-gray-600 bg-gray-100 shadow-sm">
                      {p[0]}
                    </div>
                  ))}
               </div>
               <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center group-hover:bg-teal-50 group-hover:text-teal-600 transition-colors">
                  <ArrowRight size={16} />
               </div>
            </div>
          </div>
        ))}

        {trips.length === 0 && (
            <div className="text-center py-10 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                <p className="text-gray-400">还没有行程，出发去看看世界吧！</p>
                <Link to="/create" className="inline-block mt-4 text-teal-600 font-bold">创建新行程</Link>
            </div>
        )}
      </div>
    </div>
  );
};

const ItineraryPage = () => {
  const { trip, updateActiveTrip } = useTrip();
  const [isProcessing, setIsProcessing] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [showAiModal, setShowAiModal] = useState(false);

  const handleAiGenerate = async () => {
    if (!aiInput) return;
    setIsProcessing(true);
    try {
      const newItems = await parseItineraryFromInput(aiInput);
      const updatedItinerary = [...trip.itinerary, ...newItems].sort((a, b) => a.day - b.day);
      updateActiveTrip({ ...trip, itinerary: updatedItinerary });
      setShowAiModal(false);
      setAiInput('');
    } catch (e) {
      alert('生成失败，请重试');
    } finally {
      setIsProcessing(false);
    }
  };

  // Group by day
  const days = Array.from(new Set(trip.itinerary.map(i => i.day))).sort((a, b) => a - b);

  return (
    <div className="bg-white min-h-screen">
      <Header title={trip.name} back backTo="/" />
      
      <div className="p-4">
        {/* AI Entry Point */}
        <div 
          onClick={() => setShowAiModal(true)}
          className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white p-5 rounded-2xl shadow-lg mb-8 flex items-center justify-between cursor-pointer hover:shadow-xl transition-shadow"
        >
          <div>
            <div className="flex items-center font-bold text-lg mb-1">
              <Sparkles className="mr-2" size={20} />
              AI 智能助手
            </div>
            <p className="text-xs text-white/90 leading-relaxed max-w-[200px]">
              粘贴小红书/公众号文章，一键生成行程安排。
            </p>
          </div>
          <div className="bg-white/20 p-2 rounded-full backdrop-blur-sm">
             <ChevronLeft className="rotate-180" size={20} />
          </div>
        </div>

        {days.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center text-gray-400">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                   <Calendar size={24} className="text-gray-300" />
                </div>
                <p>暂无行程安排</p>
                <p className="text-sm mt-2">点击 AI 助手开始规划！</p>
            </div>
        ) : (
            <div className="space-y-8 relative pl-2">
            {/* Vertical Line */}
            <div className="absolute left-[21px] top-4 bottom-0 w-0.5 bg-gray-100" />
            
            {days.map(day => (
                <div key={day} className="relative">
                <div className="sticky top-14 z-30 bg-white/95 backdrop-blur py-3 mb-4 flex items-center border-b border-gray-50">
                    <div className="w-11 h-11 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold z-10 shadow-lg border-4 border-white text-sm">
                    D{day}
                    </div>
                    <div className="ml-4">
                       <h3 className="font-bold text-gray-800 text-lg">第 {day} 天</h3>
                    </div>
                </div>
                
                <div className="space-y-4 pl-14">
                    {trip.itinerary.filter(i => i.day === day).map(item => (
                    <div key={item.id} className="bg-white border border-gray-100 p-4 rounded-2xl shadow-sm flex gap-3 relative hover:shadow-md transition-shadow">
                        <div className={`absolute left-0 top-6 w-1 h-8 rounded-r-full ${
                        item.type === ActivityType.FOOD ? 'bg-orange-400' : 
                        item.type === ActivityType.TRANSPORT ? 'bg-blue-400' : 'bg-teal-400'
                        }`} />
                        <div className="flex-1 ml-2">
                        <div className="flex justify-between items-start mb-1">
                            <span className="text-sm font-bold text-gray-800">{item.time}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                                item.type === ActivityType.FOOD ? 'bg-orange-50 text-orange-600' :
                                item.type === ActivityType.TRANSPORT ? 'bg-blue-50 text-blue-600' : 'bg-teal-50 text-teal-600'
                            }`}>{getActivityTypeName(item.type)}</span>
                        </div>
                        <h4 className="font-bold text-gray-900 mb-1">{item.location}</h4>
                        <p className="text-sm text-gray-500 leading-relaxed">{item.description}</p>
                        </div>
                    </div>
                    ))}
                </div>
                </div>
            ))}
            </div>
        )}
      </div>

      {/* AI Modal */}
      {showAiModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-6 shadow-2xl animate-slide-up">
            <div className="flex justify-between mb-4">
              <h3 className="font-bold text-lg">智能规划</h3>
              <button onClick={() => setShowAiModal(false)} className="text-gray-400 hover:text-gray-600">关闭</button>
            </div>
            <textarea
              className="w-full bg-gray-50 rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 mb-4 resize-none"
              rows={6}
              placeholder="粘贴小红书攻略、公众号文章链接，或者随便写点想法... 例如：'早上9点到大熊猫基地，下午去春熙路吃火锅...'"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
            />
            <button 
              onClick={handleAiGenerate}
              disabled={isProcessing}
              className="w-full bg-teal-600 active:bg-teal-700 text-white py-3.5 rounded-xl font-bold flex justify-center items-center disabled:opacity-50 transition-colors"
            >
              {isProcessing ? (
                <>
                   <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  思考中...
                </>
              ) : '生成行程'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const ExpensesPage = () => {
  const { trip, updateActiveTrip } = useTrip();
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  
  // Safe calculation to prevent division by zero or NaN
  const totalSpent = trip.expenses.reduce((sum, e) => sum + e.amount, 0);
  const participantCount = trip.participants.length > 0 ? trip.participants.length : 1;
  const perPerson = totalSpent / participantCount;
  
  const data = [
    { name: '餐饮', value: trip.expenses.filter(e => e.category === 'Food').reduce((s, e) => s + e.amount, 0), color: '#fbbf24' },
    { name: '交通', value: trip.expenses.filter(e => e.category === 'Transport').reduce((s, e) => s + e.amount, 0), color: '#60a5fa' },
    { name: '住宿', value: trip.expenses.filter(e => e.category === 'Stay').reduce((s, e) => s + e.amount, 0), color: '#a78bfa' },
    { name: '其他', value: trip.expenses.filter(e => e.category === 'Other').reduce((s, e) => s + e.amount, 0), color: '#9ca3af' },
  ].filter(d => d.value > 0);

  const handleAddExpense = () => {
    if (!amount || !desc) return;
    const val = parseFloat(amount);
    if (isNaN(val)) return;

    const newExp: Expense = {
      id: Date.now().toString(),
      amount: val,
      currency: 'CNY',
      category: 'Food', // Simplified for demo - usually a selector
      payer: '我',
      participants: trip.participants,
      description: desc,
      date: new Date().toISOString().split('T')[0]
    };
    updateActiveTrip({ ...trip, expenses: [newExp, ...trip.expenses] });
    setAmount('');
    setDesc('');
  };

  return (
    <div className="bg-gray-50 min-h-screen">
      <Header title="旅行账本" back backTo="/" />
      
      <div className="p-4">
        <div className="bg-teal-600 text-white p-6 rounded-2xl shadow-xl mb-6 relative overflow-hidden">
          <div className="relative z-10">
             <div className="text-teal-100 text-sm font-medium mb-1 uppercase tracking-wide">总支出</div>
             <div className="text-4xl font-extrabold mb-4">¥{totalSpent.toFixed(2)}</div>
             <div className="flex gap-2">
                <div className="bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-lg text-xs font-semibold border border-white/10">
                    人均: ¥{ perPerson.toFixed(2) }
                </div>
             </div>
          </div>
          <div className="absolute right-[-20px] top-[-20px] opacity-10">
             <Wallet size={150} />
          </div>
        </div>

        {/* Quick Add */}
        <div className="bg-white p-5 rounded-2xl shadow-sm mb-6 border border-gray-100">
          <h3 className="font-bold text-gray-800 mb-3 text-sm uppercase tracking-wide">快速记一笔</h3>
          <div className="flex gap-2 mb-3">
            <div className="relative flex-1">
                <span className="absolute left-3 top-3.5 text-gray-400 font-bold">¥</span>
                <input 
                  type="number" 
                  placeholder="0.00" 
                  className="w-full bg-gray-50 p-3 pl-7 rounded-xl font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                />
            </div>
            <input 
              type="text" 
              placeholder="备注 (如: 晚餐)" 
              className="flex-[2] bg-gray-50 p-3 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              value={desc}
              onChange={e => setDesc(e.target.value)}
            />
          </div>
          <button onClick={handleAddExpense} className="w-full bg-gray-900 text-white py-3 rounded-xl font-bold text-sm shadow-lg active:scale-[0.99] transition-transform">
            记一笔
          </button>
        </div>

        {/* Report */}
        {data.length > 0 && (
          <div className="bg-white p-4 rounded-2xl shadow-sm mb-6 border border-gray-100">
            <h3 className="font-bold text-gray-800 mb-2 px-1">消费构成</h3>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {data.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => `¥${value.toFixed(2)}`} 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{ right: 0 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* List */}
        <div className="space-y-3">
          {trip.expenses.map(exp => (
            <div key={exp.id} className="bg-white p-4 rounded-xl flex justify-between items-center shadow-sm border border-gray-100">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    exp.category === 'Food' ? 'bg-orange-100 text-orange-600' : 
                    exp.category === 'Transport' ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'
                }`}>
                  <Wallet size={18} />
                </div>
                <div>
                  <div className="font-bold text-gray-800">{exp.description}</div>
                  <div className="text-xs text-gray-400">{exp.payer} 支付</div>
                </div>
              </div>
              <div className="font-bold text-gray-800">-¥{exp.amount.toFixed(2)}</div>
            </div>
          ))}
          {trip.expenses.length === 0 && (
             <div className="text-center text-gray-400 py-4 text-sm">暂无支出记录</div>
          )}
        </div>
      </div>
    </div>
  );
};

const OOTDPage = () => {
  const { trip } = useTrip();
  const [advice, setAdvice] = useState<Record<number, string>>({});

  useEffect(() => {
    if (trip) {
      // Mock fetching advice for the first day for demo
      getTravelAdvice(trip.destinations[0], trip.startDate).then(text => {
         setAdvice(prev => ({...prev, 1: text }));
      });
    }
  }, [trip]);

  return (
    <div className="min-h-screen bg-white pb-6">
      <Header title="每日穿搭" back backTo="/" />
      <div className="p-4 space-y-6">
        {[1, 2, 3].map(day => (
           <div key={day} className="bg-white rounded-3xl overflow-hidden shadow-md border border-gray-100">
             <div className="bg-gray-50/80 p-4 flex justify-between items-center border-b border-gray-100">
               <div className="font-bold text-gray-800 text-lg">第 {day} 天</div>
               <div className="flex items-center text-xs font-semibold text-gray-600 bg-white px-3 py-1.5 rounded-full shadow-sm">
                 <Sun size={14} className="mr-1.5 text-yellow-500" /> 24°C 晴
               </div>
             </div>
             <div className="p-5">
                {advice[day] ? (
                    <div className="text-sm text-teal-800 mb-5 bg-teal-50 p-3 rounded-xl border border-teal-100 flex items-start">
                        <span className="mr-2 text-lg">💡</span> 
                        <span className="leading-snug">{advice[day]}</span>
                    </div>
                ) : (
                    <div className="h-16 w-full bg-gray-50 rounded-xl animate-pulse mb-5"></div>
                )}
                
                <div className="grid grid-cols-3 gap-3">
                   {['上装', '下装', '鞋履'].map((item) => (
                       <div key={item} className="aspect-[3/4] bg-gray-50 rounded-2xl flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-200 hover:border-teal-300 hover:text-teal-500 hover:bg-teal-50 transition-colors cursor-pointer group">
                          <Camera size={24} className="group-hover:scale-110 transition-transform" />
                          <span className="text-[10px] mt-2 font-medium uppercase tracking-wider">{item}</span>
                       </div>
                   ))}
                </div>
             </div>
           </div>
        ))}
      </div>
    </div>
  );
}

const CreateTripPage = () => {
    const navigate = useNavigate();
    const { addTrip } = useContext(AppContext);
    
    // Form State
    const [destination, setDestination] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [participants, setParticipants] = useState('我');

    const handleCreate = () => {
        if(!destination || !startDate || !endDate) return;

        const newTrip: Trip = {
            id: Date.now().toString(),
            name: `${destination}之旅`,
            startDate,
            endDate,
            destinations: [destination],
            participants: participants.split(',').map(p => p.trim()),
            coverImage: `https://picsum.photos/seed/${destination}/800/400`,
            itinerary: [],
            expenses: [],
            outfits: []
        };
        
        addTrip(newTrip);
        navigate('/');
    };

    return (
        <div className="min-h-screen bg-white">
            <Header title="创建行程" back backTo="/" />
            <div className="p-6 pt-10">
                <h2 className="text-3xl font-extrabold text-gray-900 mb-8 leading-tight">下一站，<br/>去哪里？</h2>
                
                <div className="space-y-6">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">目的地</label>
                        <div className="relative">
                            <MapPin className="absolute left-4 top-4 text-gray-400" size={20} />
                            <input 
                                type="text" 
                                placeholder="例如：成都" 
                                className="w-full bg-gray-50 p-4 pl-12 rounded-xl text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all" 
                                value={destination}
                                onChange={e => setDestination(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="flex gap-4">
                        <div className="flex-1">
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">开始日期</label>
                            <input 
                                type="date" 
                                className="w-full bg-gray-50 p-4 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
                                value={startDate}
                                onChange={e => setStartDate(e.target.value)}
                            />
                        </div>
                        <div className="flex-1">
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">结束日期</label>
                            <input 
                                type="date" 
                                className="w-full bg-gray-50 p-4 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
                                value={endDate}
                                onChange={e => setEndDate(e.target.value)}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">同行伙伴</label>
                        <div className="relative">
                             <UsersIcon className="absolute left-4 top-4 text-gray-400" size={20} />
                             <input 
                                type="text" 
                                placeholder="我, 小王, 小李..." 
                                className="w-full bg-gray-50 p-4 pl-12 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-teal-500" 
                                value={participants}
                                onChange={e => setParticipants(e.target.value)}
                             />
                        </div>
                    </div>
                </div>

                <button 
                    onClick={handleCreate}
                    className="w-full bg-black text-white py-4 rounded-xl font-bold text-lg mt-10 shadow-xl active:scale-[0.98] transition-all flex items-center justify-center"
                >
                    创建行程 <ArrowRight className="ml-2" size={20} />
                </button>
            </div>
        </div>
    )
}

const SharePage = () => {
    const { trip } = useTrip();
    const [copied, setCopied] = useState(false);
    
    // Simulate copying link/image
    const handleShare = () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="min-h-screen bg-gray-100 p-4 flex flex-col items-center justify-center">
             <div className="bg-white p-0 rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden mb-6 relative">
                 {/* Poster Header */}
                 <div className="relative h-64">
                    <img src={trip.coverImage} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                    <div className="absolute bottom-6 left-6 text-white">
                        <h2 className="text-3xl font-extrabold mb-1">{trip.name}</h2>
                        <p className="opacity-80 font-medium text-sm flex items-center gap-1">
                            <Calendar size={14} /> {trip.startDate} - {trip.endDate}
                        </p>
                    </div>
                 </div>
                 
                 {/* Poster Body */}
                 <div className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <div className="flex -space-x-2">
                           {trip.participants.slice(0,5).map((p,i) => (
                               <div key={i} className="w-8 h-8 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center text-xs font-bold text-gray-500">
                                   {p[0]}
                               </div>
                           ))}
                        </div>
                        <div className="text-right">
                             <div className="text-xs text-gray-400 uppercase font-bold">Total Expenses</div>
                             <div className="font-bold text-xl text-teal-600">
                                 ¥{trip.expenses.reduce((a,b)=>a+b.amount,0).toFixed(0)}
                             </div>
                        </div>
                    </div>
                    
                    <div className="space-y-3 relative">
                        <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-gray-200" />
                        {trip.itinerary.slice(0, 3).map((item, i) => (
                             <div key={i} className="flex gap-3 relative z-10">
                                 <div className="w-4 h-4 rounded-full bg-teal-500 border-2 border-white shadow-sm mt-1" />
                                 <div className="flex-1 pb-2">
                                     <div className="font-bold text-gray-800 text-sm">{item.location}</div>
                                     <div className="text-xs text-gray-400">{item.description}</div>
                                 </div>
                             </div>
                        ))}
                        {trip.itinerary.length > 3 && (
                            <div className="flex gap-3 relative z-10">
                                <div className="w-4 h-4 rounded-full bg-gray-300 border-2 border-white shadow-sm mt-1" />
                                <div className="text-xs text-gray-400 mt-1 italic">...还有 {trip.itinerary.length - 3} 个精彩活动</div>
                            </div>
                        )}
                    </div>

                    <div className="mt-8 pt-6 border-t border-gray-100 flex justify-between items-end">
                        <div>
                            <div className="text-[10px] text-gray-400">Created with</div>
                            <div className="font-bold text-gray-900 flex items-center gap-1">
                                <Sparkles size={14} className="text-teal-500" /> TravelMate AI
                            </div>
                        </div>
                        <div className="w-16 h-16 bg-gray-900 p-1 rounded-lg">
                             <div className="w-full h-full bg-white rounded border-2 border-gray-900 flex items-center justify-center">
                                 <div className="w-8 h-8 bg-gray-900/10" />
                             </div>
                        </div>
                    </div>
                 </div>
             </div>

             <p className="text-gray-500 text-sm mb-4">截图保存分享到朋友圈</p>

             <button 
                onClick={handleShare}
                className={`w-full max-w-sm py-4 rounded-xl font-bold flex items-center justify-center transition-all ${copied ? 'bg-green-500 text-white' : 'bg-white text-gray-900 shadow-md'}`}
             >
                {copied ? (
                    <>
                        <CheckCircle2 size={20} className="mr-2" /> 已复制链接
                    </>
                ) : (
                    <>
                        <Share2 size={20} className="mr-2" /> 复制分享链接
                    </>
                )}
             </button>
        </div>
    )
}

// --- App Root ---

const App = () => {
  // Initialize from localStorage or fallback to MOCK_TRIP
  const [trips, setTrips] = useState<Trip[]>(() => {
    try {
      const savedTrips = localStorage.getItem('travel_mate_trips');
      return savedTrips ? JSON.parse(savedTrips) : [MOCK_TRIP];
    } catch (e) {
      console.error("Failed to load trips from storage", e);
      return [MOCK_TRIP];
    }
  });

  // Persist to localStorage whenever trips change
  useEffect(() => {
    try {
      localStorage.setItem('travel_mate_trips', JSON.stringify(trips));
    } catch (e) {
      console.error("Failed to save trips to storage", e);
    }
  }, [trips]);

  const updateTrip = useCallback((updatedTrip: Trip) => {
    setTrips(prev => prev.map(t => t.id === updatedTrip.id ? updatedTrip : t));
  }, []);

  const addTrip = useCallback((newTrip: Trip) => {
    setTrips(prev => [newTrip, ...prev]);
  }, []);

  return (
    <AppContext.Provider value={{ trips, addTrip, updateTrip }}>
      <HashRouter>
        <div className="font-sans text-gray-900 antialiased max-w-md mx-auto min-h-screen bg-gray-50 relative shadow-2xl overflow-hidden border-x border-gray-100">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/create" element={<CreateTripPage />} />
            
            {/* Trip Context Routes */}
            <Route path="/trip/:tripId" element={<TripLayout />}>
               <Route index element={<Navigate to="itinerary" replace />} />
               <Route path="itinerary" element={<ItineraryPage />} />
               <Route path="expenses" element={<ExpensesPage />} />
               <Route path="ootd" element={<OOTDPage />} />
               <Route path="share" element={<SharePage />} />
            </Route>
          </Routes>
        </div>
      </HashRouter>
    </AppContext.Provider>
  );
};

export default App;