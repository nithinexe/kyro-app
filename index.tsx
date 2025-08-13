import { GoogleGenAI, Type } from "@google/genai";
import React, { useState, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom/client';

const API_KEY = process.env.API_KEY;

// --- Helper Functions ---
const fileToBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = error => reject(error);
});

// --- Mock Data ---
const mockLeaderboard = [
    { rank: 1, name: "Anita Sharma", points: 1250, avatar: '🥇' },
    { rank: 2, name: "Ben Carter", points: 1100, avatar: '🥈' },
    { rank: 3, name: "Chen Wei", points: 980, avatar: '🥉' },
    { rank: 4, name: "Diana Prince", points: 850, avatar: '♻️' },
    { rank: 5, name: "Leo Gonzalez", points: 720, avatar: '♻️' },
];

const mockRewards = [
    { title: "₹100 Zomato Voucher", points: 250, brandLogo: "🍴" },
    { title: "₹200 Myntra Coupon", points: 450, brandLogo: "👗" },
    { title: "1 Month Gaana Plus", points: 500, brandLogo: "🎵" },
    { title: "₹500 Amazon Gift Card", points: 1000, brandLogo: "📦" },
];

const EWASTE_CATEGORIES = [
    'Smartphones & Tablets',
    'Laptops & Computers',
    'TVs & Monitors',
    'Batteries & Power Banks',
    'Cables & Chargers',
    'Other Small Appliances',
];

// --- Components ---

const Header = () => {
    const styles = {
        header: {
            background: 'var(--card-bg)',
            padding: '1rem 5%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
            position: 'sticky',
            top: '0',
            zIndex: '1000',
        },
        logo: {
            fontSize: '1.5rem',
            fontWeight: '700',
            color: 'var(--primary-color)',
            textDecoration: 'none',
        },
        nav: {
            display: 'flex',
            gap: '1.5rem',
        },
        navLink: {
            textDecoration: 'none',
            color: 'var(--text-color)',
            fontWeight: '500',
            transition: 'color 0.2s',
        }
    };

    return (
        <header style={styles.header}>
            <a href="#" style={styles.logo}>EcoCycle</a>
            <nav style={styles.nav}>
                <a href="#schedule" style={styles.navLink} onMouseOver={e => e.currentTarget.style.color = 'var(--primary-color)'} onMouseOut={e => e.currentTarget.style.color = 'var(--text-color)'}>Schedule Pickup</a>
                <a href="#leaderboard" style={styles.navLink} onMouseOver={e => e.currentTarget.style.color = 'var(--primary-color)'} onMouseOut={e => e.currentTarget.style.color = 'var(--text-color)'}>Leaderboard</a>
                <a href="#rewards" style={styles.navLink} onMouseOver={e => e.currentTarget.style.color = 'var(--primary-color)'} onMouseOut={e => e.currentTarget.style.color = 'var(--text-color)'}>Rewards</a>
            </nav>
        </header>
    );
};

const Hero = ({ onScheduleClick }) => {
    const styles = {
        hero: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '6rem 1rem',
            background: 'linear-gradient(135deg, rgba(46, 125, 50, 0.8), rgba(76, 175, 80, 0.9)), url(https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?q=80&w=2070&auto=format&fit=crop) center/cover',
            color: 'var(--light-text-color)',
        },
        heroContent: {
            maxWidth: '800px',
        },
        h1: {
            color: 'var(--light-text-color)',
            fontSize: '3.5rem',
            textShadow: '2px 2px 4px rgba(0,0,0,0.3)',
        },
        p: {
            fontSize: '1.2rem',
            margin: '1rem 0 2rem',
            fontWeight: '300',
        },
    };
    return (
        <section style={styles.hero}>
            <div style={styles.heroContent}>
                <h1 style={styles.h1}>Turn Your E-Waste Into Rewards</h1>
                <p style={styles.p}>Schedule a free pickup for your old electronics and earn points to redeem exciting coupons. It's good for your wallet and the planet.</p>
                <button onClick={onScheduleClick} className="btn btn-secondary">Schedule a Pickup Now</button>
            </div>
        </section>
    );
};

const HowItWorks = () => {
    const styles = {
        grid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '2rem',
            marginTop: '3rem',
        },
        stepCard: {
            textAlign: 'center',
        },
        icon: {
            fontSize: '3rem',
            marginBottom: '1rem',
            color: 'var(--secondary-color)',
        },
        h3: {
            marginBottom: '0.5rem',
        }
    };
    return (
        <section className="container">
            <h2>How It Works</h2>
            <div style={styles.grid}>
                <div className="card" style={styles.stepCard}>
                    <div style={styles.icon}>📝</div>
                    <h3>1. Schedule Pickup</h3>
                    <p>Fill a simple form with your details and e-waste items. Use our AI to identify your items from a photo!</p>
                </div>
                <div className="card" style={styles.stepCard}>
                    <div style={styles.icon}>🚚</div>
                    <h3>2. We Collect</h3>
                    <p>Our team will collect the e-waste from your doorstep at your convenience, completely free of charge.</p>
                </div>
                <div className="card" style={styles.stepCard}>
                    <div style={styles.icon}>🏆</div>
                    <h3>3. Earn Rewards</h3>
                    <p>Once verified, points are added to your account. Climb the leaderboard and redeem amazing coupons.</p>
                </div>
            </div>
        </section>
    );
};

const SchedulePickupForm = () => {
    const [formData, setFormData] = useState({
        name: '', address: '', category: EWASTE_CATEGORIES[0], weight: '5', photo: null,
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [message, setMessage] = useState(null);
    const fileInputRef = useRef(null);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setFormData(prev => ({ ...prev, photo: file }));
            analyzeImage(file);
        }
    };
    
    const analyzeImage = useCallback(async (file) => {
        if (!API_KEY) {
            setMessage({ type: 'error', text: 'API_KEY is not configured. Cannot analyze image.' });
            return;
        }
        setIsAnalyzing(true);
        setMessage({ type: 'info', text: 'AI is analyzing your e-waste... 🤖' });
        try {
            const ai = new GoogleGenAI({ apiKey: API_KEY });
            const base64Data = await fileToBase64(file);

            const imagePart = {
                inlineData: {
                    mimeType: file.type,
                    data: base64Data,
                },
            };
            
            const textPart = {
                text: `Analyze the image of electronic waste. Identify the primary item. Categorize it into one of the following: ${EWASTE_CATEGORIES.join(', ')}. Provide your best estimate for the weight in kilograms. Return a single, minified JSON object with keys "category" and "estimatedWeight".`
            };

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [imagePart, textPart] },
                 config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                            category: {
                                type: Type.STRING,
                                enum: EWASTE_CATEGORIES,
                            },
                            estimatedWeight: {
                                type: Type.NUMBER,
                                description: "Estimated weight in kilograms"
                            },
                        },
                    },
                }
            });

            const result = JSON.parse(response.text);
            
            if (result.category && EWASTE_CATEGORIES.includes(result.category)) {
                setFormData(prev => ({ ...prev, category: result.category }));
            }
             if (result.estimatedWeight) {
                setFormData(prev => ({ ...prev, weight: String(Math.round(result.estimatedWeight)) }));
            }
            setMessage({ type: 'success', text: 'AI analysis complete! Please verify the details.' });

        } catch (error) {
            console.error("Gemini API Error:", error);
            setMessage({ type: 'error', text: 'AI analysis failed. Please enter details manually.' });
        } finally {
            setIsAnalyzing(false);
        }
    }, []);

    const handleSubmit = (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setMessage({ type: 'info', text: 'Submitting your request...' });

        // Mock API call to a backend like Airtable
        setTimeout(() => {
            console.log("Form Submitted:", formData);
            setIsSubmitting(false);
            setMessage({ type: 'success', text: 'Success! Your pickup is scheduled. We will contact you shortly.' });
            setFormData({ name: '', address: '', category: EWASTE_CATEGORIES[0], weight: '5', photo: null });
            if(fileInputRef.current) fileInputRef.current.value = "";
        }, 1500);
    };

    const styles = {
        formContainer: { maxWidth: '700px', margin: '0 auto' },
        form: { display: 'flex', flexDirection: 'column', gap: '1.5rem' },
        inputGroup: { display: 'flex', flexDirection: 'column' },
        label: { marginBottom: '0.5rem', fontWeight: '500' },
        input: {
            padding: '12px',
            borderRadius: '8px',
            border: '1px solid #ccc',
            fontSize: '1rem',
            transition: 'border-color 0.2s, box-shadow 0.2s',
        },
        fileInputContainer: {
            border: '2px dashed var(--secondary-color)',
            borderRadius: '8px',
            padding: '2rem',
            textAlign: 'center',
            cursor: 'pointer',
            backgroundColor: '#F0FFF0'
        },
        sliderContainer: { display: 'flex', alignItems: 'center', gap: '1rem' },
        message: (type) => ({
            padding: '1rem',
            borderRadius: '8px',
            margin: '1rem 0',
            textAlign: 'center',
            backgroundColor: type === 'success' ? '#D4EDDA' : type === 'error' ? '#F8D7DA' : '#D1ECF1',
            color: type === 'success' ? '#155724' : type === 'error' ? '#721C24' : '#0C5460',
        }),
    };

    return (
        <section id="schedule" className="container">
            <h2>Schedule a Free Pickup</h2>
            <div className="card" style={styles.formContainer}>
                <form onSubmit={handleSubmit} style={styles.form}>
                    <div style={styles.inputGroup}>
                        <label htmlFor="name" style={styles.label}>Full Name</label>
                        <input type="text" id="name" name="name" value={formData.name} onChange={handleChange} required style={styles.input} />
                    </div>
                    <div style={styles.inputGroup}>
                        <label htmlFor="address" style={styles.label}>Full Address</label>
                        <textarea id="address" name="address" value={formData.address} onChange={handleChange} required rows="3" style={styles.input}></textarea>
                    </div>
                     <div style={styles.inputGroup}>
                        <label htmlFor="photo" style={styles.label}>Upload Photo (Optional, for AI analysis)</label>
                        <div style={styles.fileInputContainer} onClick={() => fileInputRef.current.click()}>
                            {isAnalyzing ? "🤖 Analyzing..." : (formData.photo ? `Selected: ${formData.photo.name}` : "Click to upload an image")}
                        </div>
                        <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" style={{ display: 'none' }} disabled={isAnalyzing}/>
                    </div>
                    <div style={styles.inputGroup}>
                        <label htmlFor="category" style={styles.label}>E-Waste Category</label>
                        <select id="category" name="category" value={formData.category} onChange={handleChange} style={styles.input}>
                            {EWASTE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                        </select>
                    </div>
                    <div style={styles.inputGroup}>
                        <label htmlFor="weight" style={styles.label}>Estimated Weight: {formData.weight} kg</label>
                        <div style={styles.sliderContainer}>
                            <span>1kg</span>
                            <input type="range" id="weight" name="weight" min="1" max="50" value={formData.weight} onChange={handleChange} style={{ flex: 1 }} />
                            <span>50kg</span>
                        </div>
                    </div>
                    {message && <div style={styles.message(message.type)}>{message.text}</div>}
                    <button type="submit" className="btn btn-primary" disabled={isSubmitting || isAnalyzing}>
                        {isSubmitting ? 'Submitting...' : 'Request Pickup'}
                    </button>
                </form>
            </div>
        </section>
    );
};

const Leaderboard = () => {
    const styles = {
        grid: {
            display: 'grid',
            gap: '1rem',
            maxWidth: '800px',
            margin: '3rem auto'
        },
        row: {
            display: 'grid',
            gridTemplateColumns: '50px 1fr 100px',
            alignItems: 'center',
            padding: '1rem',
            gap: '1rem'
        },
        headerRow: {
            fontWeight: '600',
            color: 'var(--primary-color)',
            borderBottom: '2px solid var(--primary-color)'
        },
        userRow: {
            background: 'var(--card-bg)',
            borderRadius: 'var(--border-radius)',
            boxShadow: 'var(--shadow)',
            marginBottom: '0.5rem'
        },
        points: {
            fontWeight: '600',
            color: 'var(--accent-color)',
            textAlign: 'right'
        }
    };
    return (
        <section id="leaderboard" className="container">
            <h2>Top Recyclers</h2>
            <div style={styles.grid}>
                <div style={{...styles.row, ...styles.headerRow}}>
                    <span>Rank</span>
                    <span>Name</span>
                    <span style={{textAlign: 'right'}}>Points</span>
                </div>
                {mockLeaderboard.map(user => (
                    <div key={user.rank} style={{...styles.row, ...styles.userRow}}>
                        <span>{user.avatar} {user.rank}</span>
                        <span>{user.name}</span>
                        <span style={styles.points}>{user.points} pts</span>
                    </div>
                ))}
            </div>
        </section>
    );
};


const Rewards = () => {
    const styles = {
        grid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: '2rem',
            marginTop: '3rem',
        },
        rewardCard: {
            textAlign: 'center',
        },
        logo: {
            fontSize: '3rem',
            marginBottom: '1rem',
        },
        points: {
            fontSize: '1.2rem',
            fontWeight: '600',
            color: 'var(--accent-color)',
            margin: '1rem 0'
        }
    };
    return (
        <section id="rewards" className="container" style={{background: '#E8F5E9', borderRadius: 'var(--border-radius)'}}>
            <h2>Claim Your Rewards</h2>
            <div style={styles.grid}>
                {mockRewards.map(reward => (
                    <div key={reward.title} className="card" style={styles.rewardCard}>
                        <div style={styles.logo}>{reward.brandLogo}</div>
                        <h3>{reward.title}</h3>
                        <p style={styles.points}>{reward.points} Points</p>
                        <button className="btn btn-secondary">Redeem</button>
                    </div>
                ))}
            </div>
        </section>
    );
};


const Footer = () => {
    const styles = {
        footer: {
            background: 'var(--primary-color)',
            color: 'var(--light-text-color)',
            textAlign: 'center',
            padding: '2rem',
            marginTop: 'auto',
        },
        text: {
            opacity: '0.8'
        }
    };
    return (
        <footer style={styles.footer}>
            <p style={styles.text}>© {new Date().getFullYear()} EcoCycle Rewards. All Rights Reserved.</p>
        </footer>
    );
};

const App = () => {
    const scheduleRef = useRef(null);

    const handleScheduleClick = () => {
        document.getElementById('schedule')?.scrollIntoView({ behavior: 'smooth' });
    };

    return (
        <>
            <Header />
            <main>
                <Hero onScheduleClick={handleScheduleClick} />
                <HowItWorks />
                <SchedulePickupForm />
                <Leaderboard />
                <Rewards />
            </main>
            <Footer />
        </>
    );
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);