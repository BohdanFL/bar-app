import { useWindowDimensions } from 'react-native';

const useResponsive = () => {
    const { width, height } = useWindowDimensions();
    const isDesktop = width >= 768;
    const isWide = width >= 1100;
    const columns = isWide ? 3 : isDesktop ? 2 : 1;

    return {
        width,
        height,
        isDesktop,
        isWide,
        columns,
    };
};

export default useResponsive;
