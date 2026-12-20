'use client'

import { useEffect, useState } from 'react'
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { SlidersHorizontal } from 'lucide-react'
import { BrandsData } from './BrandsData';
import { ColorData } from './ColorData';
import { useDispatch, useSelector } from 'react-redux'
import { getCategories } from '@/redux-store/Categories/action'
import { RecursiveFilter } from './RecursiveFilter'



export default function Filter({ApplyFilters,activeBrandsId,setActiveBrandsId,activeBrand,setActiveBrand,activeColor,setActiveColor,color,setColor,brands,setBrands,ClearAllFilter, open, selectedItem, setSelectedItem, setOpen, activeCategory, setActiveCategory, activeSection, setActiveSection }) {


  const navigation = useSelector(
    (state) => state.CategoriesReducer.data
  );

   const dispatch = useDispatch();


  const getCategory = async () => {
    try {
      dispatch(getCategories());
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    getCategory();
  }, []);








  return (
    <div>


      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full border border-gray-200 dark:border-gray-800 bg-background px-4 py-2 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50"
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        Filters
      </button>
      <Dialog open={open} onClose={setOpen} className="relative z-50">
        <DialogBackdrop
          transition
          className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-500 ease-in-out data-closed:opacity-0"
        />

        <div className="fixed inset-0 overflow-hidden hide-scrollbar">
          <div className="absolute inset-0 overflow-hidden">
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10 sm:pl-16">
              <DialogPanel
                transition
                className="pointer-events-auto w-screen max-w-md transform transition duration-500 ease-in-out data-closed:translate-x-full sm:duration-700"
              >
                <div className="flex h-full flex-col overflow-y-auto bg-background text-foreground border-l border-gray-200 dark:border-gray-800 shadow-2xl hide-scrollbar">
                  <div className="flex-1 overflow-y-auto hide-scrollbar px-4 py-6 sm:px-6">
                    <div className="flex items-start justify-between">
                      <DialogTitle className="text-lg font-bold text-foreground">Filters</DialogTitle>
                      <div className="ml-3 flex h-7 items-center">
                        <button
                          type="button"
                          onClick={() => setOpen(false)}
                          className="relative -m-2 p-2 rounded-full text-gray-400 hover:text-foreground hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                        >
                          <span className="absolute -inset-0.5" />
                          <span className="sr-only">Close panel</span>
                          <XMarkIcon aria-hidden="true" className="size-5" />
                        </button>
                      </div>
                    </div>


                    <div className="py-5 w-full space-y-3">

                     {navigation.map((category) => (
  <RecursiveFilter
    key={category.id}
    node={category}
    activeNode={activeCategory}
    setActiveNode={setActiveCategory}
    selectedItem={selectedItem}
    setSelectedItem={setSelectedItem}
  />
))}



<div className="rounded-xl border border-gray-200 dark:border-gray-800">
  {/* CATEGORY HEADER */}
  <button
    onClick={() =>
      setActiveColor(activeColor === ColorData.id ? null : ColorData.id)
    }
    className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-semibold rounded-xl hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors cursor-pointer"
  >
    {ColorData.name}
    <span className="text-base text-gray-500 dark:text-gray-400">
      {activeColor === ColorData.id ? "−" : "+"}
    </span>
  </button>

  {/* COLOR ITEMS */}
  {activeColor === ColorData.id && (
    <div className="px-4 py-3 space-y-2">
      {ColorData.items.map((item) => (
        <label
          key={item.name}
          className="flex items-center gap-2 cursor-pointer text-sm
                     text-gray-600 dark:text-gray-400 hover:text-foreground transition-colors"
        >
          <input
            type="checkbox"
            checked={color === item.name}
            onChange={() => setColor(item.name)}
            className="h-4 w-4 accent-yellow-500 cursor-pointer"
          />
          {item.name}
        </label>
      ))}
    </div>
  )}
</div>



{
  BrandsData.map((items)=>activeBrand===items.id &&
<div className="rounded-xl border border-gray-200 dark:border-gray-800" key={items.id}>
  {/* CATEGORY HEADER */}
  <button
  onClick={()=>setActiveBrandsId(activeBrand===activeBrandsId?null:activeBrand)}
    className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-semibold rounded-xl hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors cursor-pointer"
  >
    Brands
    <span className="text-base text-gray-500 dark:text-gray-400">
      {activeBrand ===activeBrandsId ? "−" : "+"}
    </span>
  </button>

  {/* COLOR ITEMS */}
  {activeBrand ===activeBrandsId  && (
    <div className="px-4 py-3 space-y-2">
      {items.items.map((item) => (
        <label
          key={item.name}
          className="flex items-center gap-2 cursor-pointer text-sm
                     text-gray-600 dark:text-gray-400 hover:text-foreground transition-colors"
        >
          <input
            type="checkbox"
            checked={brands === item.name}
            onChange={() => setBrands(item.name)}
            className="h-4 w-4 accent-yellow-500 cursor-pointer"
          />
          {item.name}
        </label>
      ))}
    </div>
  )}
</div>)
}


                     


                    </div>

                  </div>
                  <div className='sticky bottom-0 z-10 flex gap-3 border-t border-gray-200 dark:border-gray-800 bg-background p-4'>
  <button onClick={()=>ClearAllFilter()} className='flex-1 rounded-full border border-gray-200 dark:border-gray-800 px-6 py-2.5 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors cursor-pointer'>
    Clear all
  </button>

  <button onClick={()=>ApplyFilters()} className='flex-1 rounded-full bg-yellow-400 hover:bg-yellow-500 px-6 py-2.5 text-sm font-semibold text-black shadow-sm transition-colors cursor-pointer'>
    Apply
  </button>
</div>


                </div>
              </DialogPanel>
            </div>
          </div>
        </div>
      </Dialog>

    </div>
  )
}
