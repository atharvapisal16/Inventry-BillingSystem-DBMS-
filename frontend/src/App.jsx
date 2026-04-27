import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  LayoutDashboard, 
  Package, 
  Users, 
  FileText, 
  PlusCircle, 
  AlertTriangle, 
  Search, 
  TrendingUp, 
  ShoppingCart,
  CheckCircle2,
  XCircle,
  RefreshCw,
  History
} from 'lucide-react';

const API_BASE = '/api';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [logs, setLogs] = useState([]);
  const [analytics, setAnalytics] = useState({ category_revenue: [], total_stock_value: 0, monthly_sales: [] });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [searchTerm, setSearchTerm] = useState('');

  // Form states
  const [newProduct, setNewProduct] = useState({ name: '', category: '', price: '', stock: '' });
  const [newCustomer, setNewCustomer] = useState({ name: '', email: '', phone: '' });
  const [newInvoice, setNewInvoice] = useState({ customer_id: '', items: [{ product_id: '', quantity: 1 }] });
  const [lockingStrategy, setLockingStrategy] = useState('pessimistic');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    await Promise.all([fetchProducts(), fetchCustomers(), fetchInvoices(), fetchLogs(), fetchAnalytics()]);
    setLoading(false);
  };

  const fetchProducts = async () => {
    try {
      const res = await axios.get(`${API_BASE}/products${searchTerm ? `?search=${searchTerm}` : ''}`);
      setProducts(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchCustomers = async () => {
    try {
      const res = await axios.get(`${API_BASE}/customers`);
      setCustomers(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchInvoices = async () => {
    try {
      const res = await axios.get(`${API_BASE}/invoices`);
      setInvoices(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await axios.get(`${API_BASE}/logs`);
      setLogs(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await axios.get(`${API_BASE}/analytics`);
      setAnalytics(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchProducts();
    }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm]);

  const showMsg = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 5000);
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE}/products`, newProduct);
      showMsg('Product added successfully!');
      setNewProduct({ name: '', category: '', price: '', stock: '' });
      fetchProducts();
      fetchAnalytics();
    } catch (err) {
      showMsg(err.response?.data?.error || 'Error adding product', 'error');
    }
  };

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE}/customers`, newCustomer);
      showMsg('Customer registered!');
      setNewCustomer({ name: '', email: '', phone: '' });
      fetchCustomers();
    } catch (err) {
      showMsg(err.response?.data?.error || 'Error registering customer', 'error');
    }
  };

  const handleAddInvoiceItem = () => {
    setNewInvoice({
      ...newInvoice,
      items: [...newInvoice.items, { product_id: '', quantity: 1 }]
    });
  };

  const handleInvoiceItemChange = (index, field, value) => {
    const newItems = [...newInvoice.items];
    newItems[index][field] = value;
    setNewInvoice({ ...newInvoice, items: newItems });
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    if (!newInvoice.customer_id) return showMsg('Please select a customer', 'error');
    
    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/invoices?strategy=${lockingStrategy}`, {
        customer_id: parseInt(newInvoice.customer_id),
        items: newInvoice.items.map(item => ({
          product_id: parseInt(item.product_id),
          quantity: parseInt(item.quantity)
        }))
      });
      showMsg(res.data.message);
      setNewInvoice({ customer_id: '', items: [{ product_id: '', quantity: 1 }] });
      fetchInvoices();
      fetchProducts();
      fetchAnalytics();
      setActiveTab('invoices');
    } catch (err) {
      showMsg(err.response?.data?.error || 'Error creating invoice', 'error');
    } finally {
      setLoading(false);
    }
  };

  const runConcurrencyTest = async () => {
    if (products.length === 0 || customers.length === 0) {
      return showMsg('Need at least one product and customer for test', 'error');
    }
    
    setLoading(true);
    showMsg('Firing 10 concurrent requests...', 'info');
    
    const payload = {
      customer_id: customers[0].id,
      items: [{ product_id: products[0].id, quantity: 1 }]
    };

    const requests = Array(10).fill().map(() => 
      axios.post(`${API_BASE}/invoices?strategy=${lockingStrategy}`, payload)
        .catch(err => err.response)
    );

    const results = await Promise.all(requests);
    const successes = results.filter(r => r.status === 201).length;
    const failures = results.filter(r => r.status !== 201).length;

    showMsg(`Test Result: ${successes} Succeeded, ${failures} Failed (Conflict/No Stock)`, 'info');
    fetchInvoices();
    fetchProducts();
    fetchAnalytics();
    setLoading(false);
  };

  const totalRevenue = invoices.reduce((sum, inv) => sum + inv.total_amount, 0);
  const lowStockCount = products.filter(p => p.stock < 5).length;

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col">
        <div className="p-6 flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg">
            <TrendingUp size={24} />
          </div>
          <span className="text-xl font-bold tracking-tight">InvBill Pro</span>
        </div>
        
        <nav className="flex-1 px-4 py-4 space-y-1">
          <SidebarItem icon={<LayoutDashboard size={20}/>} label="Dashboard" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <SidebarItem icon={<Package size={20}/>} label="Products" active={activeTab === 'products'} onClick={() => setActiveTab('products')} />
          <SidebarItem icon={<Users size={20}/>} label="Customers" active={activeTab === 'customers'} onClick={() => setActiveTab('customers')} />
          <SidebarItem icon={<FileText size={20}/>} label="Invoices" active={activeTab === 'invoices'} onClick={() => setActiveTab('invoices')} />
          <SidebarItem icon={<History size={20}/>} label="Activity Log" active={activeTab === 'logs'} onClick={() => setActiveTab('logs')} />
          <SidebarItem icon={<PlusCircle size={20}/>} label="New Invoice" active={activeTab === 'create-invoice'} onClick={() => setActiveTab('create-invoice')} />
        </nav>
        
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/50">
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center font-bold">A</div>
            <div className="text-sm">
              <p className="font-medium">Admin User</p>
              <p className="text-slate-400 text-xs">System Manager</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="h-16 bg-white border-b flex items-center justify-between px-8">
          <h2 className="text-xl font-semibold capitalize">{activeTab.replace('-', ' ')}</h2>
          <div className="flex items-center gap-4">
            {activeTab === 'products' && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text" 
                  placeholder="Search products..." 
                  className="pl-10 pr-4 py-2 bg-slate-100 border-none rounded-full text-sm focus:ring-2 focus:ring-blue-500 w-64"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>
            )}
            <button onClick={fetchData} className="p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors">
              <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-8">
          {message.text && (
            <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300 ${
              message.type === 'error' ? 'bg-red-50 text-red-700 border border-red-100' : 
              message.type === 'info' ? 'bg-blue-50 text-blue-700 border border-blue-100' :
              'bg-emerald-50 text-emerald-700 border border-emerald-100'
            }`}>
              {message.type === 'error' ? <XCircle size={20}/> : message.type === 'info' ? <AlertTriangle size={20}/> : <CheckCircle2 size={20}/>}
              <span className="font-medium">{message.text}</span>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Total Revenue" value={`$${totalRevenue.toLocaleString()}`} icon={<TrendingUp className="text-blue-600"/>} trend="+12% from last month" />
                <StatCard title="Stock Inventory Value" value={`$${analytics.total_stock_value.toLocaleString()}`} icon={<Package className="text-emerald-600"/>} trend="Current valuation" />
                <StatCard title="Low Stock Items" value={lowStockCount} icon={<AlertTriangle className="text-amber-600"/>} trend="Requires attention" warning={lowStockCount > 0} />
                <StatCard title="Active Customers" value={customers.length} icon={<Users className="text-purple-600"/>} trend="Growing base" />
              </div>

              {/* Recent Activity Section */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-white p-6 rounded-2xl shadow-sm border">
                  <h3 className="text-lg font-bold mb-4">Recent Invoices</h3>
                  <div className="space-y-4">
                    {invoices.slice(0, 5).map(inv => (
                      <div key={inv.id} className="flex items-center justify-between p-3 hover:bg-slate-50 rounded-xl transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="bg-slate-100 p-2 rounded-lg text-slate-600">
                            <FileText size={18}/>
                          </div>
                          <div>
                            <p className="font-semibold text-sm">Invoice #{inv.id}</p>
                            <p className="text-xs text-slate-500">{new Date(inv.invoice_date).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <p className="font-bold text-blue-600">${inv.total_amount.toFixed(2)}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border">
                  <h3 className="text-lg font-bold mb-4">Sales by Category</h3>
                  <div className="space-y-4">
                    {analytics.category_revenue.length === 0 ? (
                      <p className="text-center text-slate-400 py-8 text-sm">No sales data yet</p>
                    ) : (
                      analytics.category_revenue.map((item, idx) => (
                        <div key={idx} className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="font-medium text-slate-700">{item.category}</span>
                            <span className="font-bold text-blue-600">${item.revenue.toFixed(2)}</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2">
                            <div 
                              className="bg-blue-500 h-2 rounded-full transition-all duration-1000" 
                              style={{ width: `${(item.revenue / (totalRevenue || 1)) * 100}%` }}
                            ></div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  
                  <div className="mt-8 pt-6 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">DBMS Implementation Insight</h4>
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-[11px] font-mono text-slate-600">
                      <p className="mb-2">-- Complex Aggregation Query</p>
                      <p className="text-blue-600">SELECT category, SUM(qty * price)</p>
                      <p className="text-blue-600">FROM product JOIN invoice_item</p>
                      <p className="text-blue-600">GROUP BY category;</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'products' && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border">
                <h3 className="text-lg font-bold mb-4">Add New Product</h3>
                <form onSubmit={handleCreateProduct} className="flex flex-wrap gap-4">
                  <input type="text" placeholder="Product Name" value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} className="flex-1 min-w-[200px] border p-2.5 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" required />
                  <select value={newProduct.category} onChange={e => setNewProduct({...newProduct, category: e.target.value})} className="border p-2.5 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-white" required>
                    <option value="">Select Category</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Hardware">Hardware</option>
                    <option value="Software">Software</option>
                    <option value="Stationery">Stationery</option>
                    <option value="Services">Services</option>
                  </select>
                  <input type="number" placeholder="Price" value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: e.target.value})} className="w-32 border p-2.5 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" required step="0.01" />
                  <input type="number" placeholder="Initial Stock" value={newProduct.stock} onChange={e => setNewProduct({...newProduct, stock: e.target.value})} className="w-32 border p-2.5 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" required />
                  <button type="submit" className="bg-blue-600 text-white px-6 py-2.5 rounded-xl hover:bg-blue-700 transition-colors font-semibold flex items-center gap-2">
                    <PlusCircle size={18}/> Add
                  </button>
                </form>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="px-6 py-4 font-semibold text-slate-600">Product</th>
                      <th className="px-6 py-4 font-semibold text-slate-600">Category</th>
                      <th className="px-6 py-4 font-semibold text-slate-600">Price</th>
                      <th className="px-6 py-4 font-semibold text-slate-600">Stock</th>
                      <th className="px-6 py-4 font-semibold text-slate-600">Version</th>
                      <th className="px-6 py-4 font-semibold text-slate-600">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {products.map(p => (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold">{p.name}</div>
                          <div className="text-xs text-slate-400">ID: #{p.id}</div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded-md text-[10px] font-bold uppercase">{p.category}</span>
                        </td>
                        <td className="px-6 py-4 font-medium text-blue-600">${p.price.toFixed(2)}</td>
                        <td className="px-6 py-4">
                          <span className={`font-bold ${p.stock < 5 ? 'text-red-500' : 'text-slate-700'}`}>{p.stock}</span>
                        </td>
                        <td className="px-6 py-4 text-slate-400">{p.version}</td>
                        <td className="px-6 py-4">
                          {p.stock < 5 ? (
                            <span className="px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-bold uppercase tracking-wider">Low Stock</span>
                          ) : (
                            <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold uppercase tracking-wider">Available</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'customers' && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border">
                <h3 className="text-lg font-bold mb-4">Register Customer</h3>
                <form onSubmit={handleCreateCustomer} className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <input type="text" placeholder="Full Name" value={newCustomer.name} onChange={e => setNewCustomer({...newCustomer, name: e.target.value})} className="border p-2.5 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" required />
                  <input type="email" placeholder="Email Address" value={newCustomer.email} onChange={e => setNewCustomer({...newCustomer, email: e.target.value})} className="border p-2.5 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" />
                  <input type="text" placeholder="Phone Number" value={newCustomer.phone} onChange={e => setNewCustomer({...newCustomer, phone: e.target.value})} className="border p-2.5 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" />
                  <button type="submit" className="bg-purple-600 text-white px-6 py-2.5 rounded-xl hover:bg-purple-700 transition-colors font-semibold flex items-center justify-center gap-2">
                    <PlusCircle size={18}/> Register
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {customers.map(c => (
                  <div key={c.id} className="bg-white p-6 rounded-2xl shadow-sm border hover:border-blue-300 transition-colors">
                    <div className="flex items-start justify-between mb-4">
                      <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-xl">
                        {c.name.charAt(0)}
                      </div>
                      <span className="text-xs text-slate-400 font-mono">ID: #{c.id}</span>
                    </div>
                    <h4 className="text-lg font-bold mb-1">{c.name}</h4>
                    <p className="text-slate-500 text-sm mb-4">{c.email || 'No email provided'}</p>
                    <div className="flex items-center gap-2 text-slate-600 text-sm">
                      <PlusCircle size={14} className="rotate-45"/> {c.phone || 'N/A'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'invoices' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border">
                <div>
                  <h3 className="text-lg font-bold">Transaction History</h3>
                  <p className="text-sm text-slate-500">View and manage all system invoices</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                  <div className="flex items-center bg-slate-100 rounded-xl p-1">
                    <button 
                      onClick={() => setLockingStrategy('pessimistic')} 
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${lockingStrategy === 'pessimistic' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}
                    >Pessimistic</button>
                    <button 
                      onClick={() => setLockingStrategy('optimistic')} 
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${lockingStrategy === 'optimistic' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500'}`}
                    >Optimistic</button>
                  </div>
                  <button 
                    onClick={runConcurrencyTest} 
                    disabled={loading} 
                    className="bg-slate-900 text-white px-6 py-2.5 rounded-xl hover:bg-slate-800 transition-colors font-semibold flex items-center gap-2 disabled:opacity-50"
                  >
                    <RefreshCw size={18} className={loading ? 'animate-spin' : ''}/> Concurrency Test
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {invoices.map(inv => (
                  <div key={inv.id} className="bg-white p-6 rounded-2xl shadow-sm border hover:shadow-md transition-shadow">
                    <div className="flex flex-col md:flex-row justify-between gap-6">
                      <div className="flex gap-4">
                        <div className="bg-emerald-50 text-emerald-600 p-4 rounded-2xl flex items-center justify-center">
                          <FileText size={24}/>
                        </div>
                        <div>
                          <div className="flex items-center gap-3 mb-1">
                            <h4 className="font-bold text-lg">Invoice #{inv.id}</h4>
                            <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-500 rounded font-mono">
                              {new Date(inv.invoice_date).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-slate-600 font-medium">Customer: {customers.find(c => c.id === inv.customer_id)?.name || 'Unknown'}</p>
                        </div>
                      </div>
                      <div className="flex flex-col md:items-end justify-center">
                        <p className="text-2xl font-black text-blue-600">${inv.total_amount.toFixed(2)}</p>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {inv.items.map((item, idx) => (
                            <span key={idx} className="text-[10px] px-2 py-1 bg-slate-100 text-slate-600 rounded-lg font-bold uppercase">
                              {item.product_name} x{item.quantity}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border">
                <h3 className="text-lg font-bold">System Audit Logs</h3>
                <p className="text-sm text-slate-500">Track all significant system activities and stock movements</p>
              </div>
              
              <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                <div className="divide-y">
                  {logs.length === 0 ? (
                    <div className="p-12 text-center text-slate-400">No activity logs found.</div>
                  ) : (
                    logs.map(log => (
                      <div key={log.id} className="p-4 hover:bg-slate-50 flex items-start gap-4 transition-colors">
                        <div className={`p-2 rounded-lg mt-1 ${
                          log.action.includes('CREATED') ? 'bg-emerald-100 text-emerald-600' : 
                          log.action.includes('ERROR') ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'
                        }`}>
                          <History size={18} />
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between items-start">
                            <span className="font-bold text-slate-900">{log.action.replace('_', ' ')}</span>
                            <span className="text-xs text-slate-400">{new Date(log.timestamp).toLocaleString()}</span>
                          </div>
                          <p className="text-sm text-slate-600 mt-1">{log.details}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'create-invoice' && (
            <div className="max-w-2xl mx-auto">
              <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-100">
                <div className="flex items-center gap-3 mb-8">
                  <div className="bg-emerald-600 p-3 rounded-2xl text-white shadow-lg shadow-emerald-200">
                    <ShoppingCart size={24}/>
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">New Sale</h2>
                    <p className="text-slate-500">Create a billing invoice and update stock</p>
                  </div>
                </div>

                <form onSubmit={handleCreateInvoice} className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">Customer</label>
                    <select 
                      value={newInvoice.customer_id} 
                      onChange={e => setNewInvoice({...newInvoice, customer_id: e.target.value})} 
                      className="w-full border-2 border-slate-100 p-3 rounded-xl focus:border-blue-500 focus:ring-0 transition-colors outline-none appearance-none bg-slate-50"
                      required
                    >
                      <option value="">Select a customer</option>
                      {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <label className="block text-sm font-bold text-slate-700">Order Items</label>
                      <button type="button" onClick={handleAddInvoiceItem} className="text-blue-600 text-sm font-bold hover:underline flex items-center gap-1">
                        <PlusCircle size={14}/> Add Item
                      </button>
                    </div>
                    
                    {newInvoice.items.map((item, index) => (
                      <div key={index} className="flex gap-3 animate-in zoom-in-95 duration-200">
                        <select 
                          value={item.product_id} 
                          onChange={e => handleInvoiceItemChange(index, 'product_id', e.target.value)} 
                          className="flex-1 border-2 border-slate-100 p-3 rounded-xl focus:border-blue-500 outline-none bg-slate-50" 
                          required
                        >
                          <option value="">Choose product...</option>
                          {products.map(p => (
                            <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                              {p.name} (${p.price.toFixed(2)}) - Stock: {p.stock}
                            </option>
                          ))}
                        </select>
                        <input 
                          type="number" 
                          placeholder="Qty" 
                          value={item.quantity} 
                          onChange={e => handleInvoiceItemChange(index, 'quantity', e.target.value)} 
                          className="w-24 border-2 border-slate-100 p-3 rounded-xl focus:border-blue-500 outline-none bg-slate-50" 
                          min="1" 
                          required 
                        />
                      </div>
                    ))}
                  </div>

                  <div className="pt-6 border-t flex flex-col gap-4">
                    <div className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl">
                      <div>
                        <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1">Locking Strategy</p>
                        <p className="text-sm font-medium text-slate-700 capitalize">{lockingStrategy} Mode</p>
                      </div>
                      <div className="flex bg-white rounded-lg p-1 border">
                        <button type="button" onClick={() => setLockingStrategy('pessimistic')} className={`px-3 py-1 text-xs font-bold rounded ${lockingStrategy === 'pessimistic' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>Pessimistic</button>
                        <button type="button" onClick={() => setLockingStrategy('optimistic')} className={`px-3 py-1 text-xs font-bold rounded ${lockingStrategy === 'optimistic' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>Optimistic</button>
                      </div>
                    </div>

                    <button 
                      type="submit" 
                      disabled={loading} 
                      className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 disabled:opacity-50 active:scale-[0.98]"
                    >
                      {loading ? 'Processing Transaction...' : 'Generate Invoice'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick }) {
  return (
    <button 
      onClick={onClick} 
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
        active ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:text-white hover:bg-slate-800'
      }`}
    >
      {icon}
      <span className="font-medium">{label}</span>
    </button>
  );
}

function StatCard({ title, value, icon, trend, warning }) {
  return (
    <div className={`bg-white p-6 rounded-2xl shadow-sm border transition-all hover:shadow-md ${warning ? 'border-amber-200 bg-amber-50/30' : ''}`}>
      <div className="flex justify-between items-start mb-4">
        <div className="p-3 bg-slate-50 rounded-xl">
          {icon}
        </div>
        {warning && <div className="animate-pulse bg-amber-400 w-2 h-2 rounded-full"></div>}
      </div>
      <h3 className="text-slate-500 text-sm font-medium mb-1">{title}</h3>
      <div className="text-2xl font-black mb-2">{value}</div>
      <p className="text-xs text-slate-400 font-medium">{trend}</p>
    </div>
  );
}

export default App;
