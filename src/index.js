// Importing necessary packages and components
import React, {
  useState,
  useRef,
  forwardRef,
  useImperativeHandle,
  useEffect,
} from 'react';
import {
  Animated,
  PanResponder,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Platform,
  View,
  Dimensions,
} from 'react-native';
import styles from './style';

// Get device screen height (for % based snap points)
const {height: SCREEN_HEIGHT} = Dimensions.get('window');

// Creating the RBSheet component
const RBSheet = forwardRef((props, ref) => {
  // Props destructuring
  const {
    height = 260,
    snapPoints = null, // NEW: array of snap points
    openDuration = 300,
    closeDuration = 200,
    closeOnPressMask = true,
    closeOnPressBack = false,
    draggable = false,
    dragOnContent = false,
    useNativeDriver = false,
    customStyles = {},
    customModalProps = {},
    customAvoidingViewProps = {},
    onOpen = null,
    onClose = null,
    children = <View />,
  } = props;

  // Using useState hook to manage modal visibility
  const [modalVisible, setModalVisible] = useState(false);

  // Using useRef hook to reference animated values
  const animatedHeight = useRef(new Animated.Value(0)).current;
  const pan = useRef(new Animated.Value(0)).current; // NEW: single value for vertical drag

  // Helper: convert snapPoints (percentages or numbers) into pixels
  const normalizedSnapPoints = snapPoints
    ? snapPoints.map(p =>
        typeof p === 'string' && p.includes('%')
          ? (parseFloat(p) / 100) * SCREEN_HEIGHT
          : Number(p),
      )
    : [height]; // fallback to single height

  const maxSnapPoint = Math.max(...normalizedSnapPoints);

  // Keep track of current snap index
  const currentSnapIndex = useRef(normalizedSnapPoints.length - 1);

  // Exposing component methods to parent via useImperativeHandle hook
  useImperativeHandle(ref, () => ({
    open: (index = normalizedSnapPoints.length - 1) => {
      currentSnapIndex.current = index;
      handleSetVisible(true, normalizedSnapPoints[index]);
    },
    close: () => handleSetVisible(false),
  }));

  // Function to create PanResponder
  const createPanResponder = () => {
    return PanResponder.create({
      // Respond only if draggable is true
      onStartShouldSetPanResponder: () => draggable,

      // Respond if draggable and dragging downward or upward
      onMoveShouldSetPanResponder: (e, gestureState) =>
        draggable && Math.abs(gestureState.dy) > 2,

      // Update pan value (drag sheet with finger)
      onPanResponderMove: (e, gestureState) => {
        const newHeight =
          normalizedSnapPoints[currentSnapIndex.current] - gestureState.dy;

        // Prevent dragging beyond screen or below 0
        if (newHeight >= 0 && newHeight <= maxSnapPoint) {
          pan.setValue(newHeight);
        }
      },

      // Handle when the user releases finger
      onPanResponderRelease: (e, gestureState) => {
        const releaseHeight =
          normalizedSnapPoints[currentSnapIndex.current] - gestureState.dy;

        // Find closest snap point
        let closest = normalizedSnapPoints[0];
        let closestIndex = 0;
        normalizedSnapPoints.forEach((p, i) => {
          if (Math.abs(p - releaseHeight) < Math.abs(closest - releaseHeight)) {
            closest = p;
            closestIndex = i;
          }
        });

        currentSnapIndex.current = closestIndex;

        // Animate to closest snap point
        Animated.spring(pan, {
          toValue: closest,
          useNativeDriver: false,
        }).start();
      },
    });
  };

  // Referencing the panResponder
  const panResponder = useRef(createPanResponder()).current;

  // Function to handle the visibility of the modal
  const handleSetVisible = (visible, toValue = height) => {
    if (visible) {
      setModalVisible(true);
      if (typeof onOpen === 'function') onOpen();

      Animated.timing(pan, {
        toValue,
        duration: openDuration,
        useNativeDriver: false,
      }).start();
    } else {
      Animated.timing(pan, {
        toValue: 0,
        duration: closeDuration,
        useNativeDriver: false,
      }).start(() => {
        setModalVisible(false);
        if (typeof onClose === 'function') onClose();
      });
    }
  };

  // Returning the RBSheet component
  return (
    <Modal
      testID="Modal"
      transparent
      visible={modalVisible}
      onRequestClose={closeOnPressBack ? () => handleSetVisible(false) : null}
      {...customModalProps}>
      <KeyboardAvoidingView
        testID="KeyboardAvoidingView"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.wrapper, customStyles.wrapper]}
        {...customAvoidingViewProps}>
        <TouchableOpacity
          testID="TouchableOpacity"
          style={styles.mask}
          activeOpacity={1}
          onPress={closeOnPressMask ? () => handleSetVisible(false) : null}
        />
        <Animated.View
          testID="AnimatedView"
          {...(dragOnContent && panResponder.panHandlers)}
          style={[
            styles.container,
            {height: pan}, // height follows pan value
            customStyles.container,
          ]}>
          {draggable && (
            <View
              testID="DraggableView"
              {...(!dragOnContent && panResponder.panHandlers)}
              style={styles.draggableContainer}>
              <View
                testID="DraggableIcon"
                style={[styles.draggableIcon, customStyles.draggableIcon]}
              />
            </View>
          )}
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

// Exporting the RBSheet component
export default RBSheet;
