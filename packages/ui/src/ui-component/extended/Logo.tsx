import logo from '@/assets/images/aria_logo.svg'

import { useSelector } from 'react-redux'

// ==============================|| LOGO ||============================== //

const Logo = () => {
    const customization = useSelector((state) => state.customization)

    return (
        <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'row', marginLeft: '10px', gap: '10px' }}>
            <img
                style={{ objectFit: 'contain', height: 32, width: 32 }}
                src={logo}
                alt='Aria'
            />
            <span
                style={{
                    fontSize: '1.5rem',
                    fontWeight: 600,
                    color: customization.isDarkMode ? '#fff' : '#1e293b',
                    fontFamily: "'Inter', 'Roboto', sans-serif"
                }}
            >
                Aria
            </span>
        </div>
    )
}

export default Logo
