import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider } from './src/context/AuthContext';
import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import ClassesScreen from './src/screens/ClassesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import CreateExamScreen from './src/screens/CreateExamScreen';
import CreateStudentScreen from './src/screens/CreateStudentScreen';
import NewSubmissionScreen from './src/screens/NewSubmissionScreen';
import AnalyseScreen from './src/screens/AnalyseScreen';
import ReportScreen from './src/screens/ReportScreen';
import { colors } from './src/theme/tokens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerTitleAlign: 'center',
        tabBarActiveTintColor: colors.oak,
        tabBarInactiveTintColor: colors.muted,
        tabBarIcon: ({ color, size, focused }) => {
          let iconName = 'ellipse-outline';
          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Class') {
            iconName = focused ? 'school' : 'school-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Class" component={ClassesScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <Stack.Navigator initialRouteName="Login" screenOptions={{ headerTitleAlign: 'center' }}>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Dashboard" component={MainTabs} options={{ headerShown: false }} />
          <Stack.Screen name="CreateExam" component={CreateExamScreen} options={{ title: 'Create Exam Template' }} />
          <Stack.Screen name="CreateStudent" component={CreateStudentScreen} options={{ title: 'Add Student' }} />
          <Stack.Screen name="NewSubmission" component={NewSubmissionScreen} options={{ title: 'New Submission' }} />
          <Stack.Screen name="Analyse" component={AnalyseScreen} />
          <Stack.Screen name="Report" component={ReportScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </AuthProvider>
  );
}
