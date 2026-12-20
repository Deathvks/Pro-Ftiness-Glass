/* frontend/src/hooks/useNutritionData.js */
import { useState, useEffect, useMemo } from 'react';
import * as nutritionService from '../services/nutritionService';
import { useToast } from './useToast';
import { ITEMS_PER_PAGE } from './useNutritionConstants';
import { filterAndSortSmart, normalizeSearchText } from '../utils/fuzzySearch';

export const useNutritionData = (
  activeTab,
  favoriteMeals,
  searchTerm,
  favoritesPage
) => {
  const [recentMeals, setRecentMeals] = useState([]);
  const [isLoadingRecents, setIsLoadingRecents] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    const fetchRecents = async () => {
      setIsLoadingRecents(true);
      try {
        const recentsData = await nutritionService.getRecentMeals();
        setRecentMeals(recentsData);
      } catch (error) {
        addToast('Error al cargar comidas recientes.', 'error');
        setRecentMeals([]); // Asegurarse de que esté vacío en caso de error
      } finally {
        setIsLoadingRecents(false);
      }
    };
    if (activeTab === 'recent') {
      fetchRecents();
    }
  }, [activeTab, addToast]);

  const filteredFavorites = useMemo(() => {
    const sortedBase = favoriteMeals.toSorted((a, b) => (a.name || '').localeCompare(b.name || ''));
    if (!normalizeSearchText(searchTerm)) return sortedBase;
    return filterAndSortSmart(sortedBase, searchTerm, (meal) => `${meal.name || ''} ${meal.brand || ''}`);
  }, [favoriteMeals, searchTerm]);

  const filteredRecents = useMemo(() => {
    if (!normalizeSearchText(searchTerm)) return recentMeals;
    return filterAndSortSmart(recentMeals, searchTerm, (meal) => `${meal.description || meal.name || ''} ${meal.brand || ''}`);
  }, [recentMeals, searchTerm]);

  const totalPages = Math.ceil(filteredFavorites.length / ITEMS_PER_PAGE) || 1;
  const safePage = Math.min(Math.max(1, favoritesPage), totalPages);

  const paginatedFavorites = useMemo(() => {
    const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredFavorites.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredFavorites, safePage]);

  return {
    recentMeals,
    isLoadingRecents,
    filteredFavorites,
    filteredRecents,
    paginatedFavorites,
    totalPages,
  };
};