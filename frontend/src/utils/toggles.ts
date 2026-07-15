
export const toggles = {

    isCatalog: {
        checkedChildren:"catalogue",
        unCheckedChildren:"archives",
        tipLabel:"перемикач між архівом і каталогом",
        defaultValue:true
    },

    filterPresetUsed: {
        checkedChildren:"activePreset",
        unCheckedChildren:"inactivePreset",
        tipLabel:"якщо активувати пресет, то фільтр (окрім дати) " +
            "збережеться після формування звіту",
    },

    displayDevtoolRHF: {
        // checkedChildren:"displayDevtoolRHF",
        // unCheckedChildren:"doNotDisplayDevtoolRHF",
        checkedChildren:"відображати Tanstack React Hook Form DevTools",
        unCheckedChildren:"не відображати Tanstack React Hook Form DevTools",
        tipLabel:"якщо активувати пресет, то буде відображатися DevTool React Hook Form",
    },
    // відображати
    // не відображати
    displayDevtoolRQ: {
        checkedChildren:"відображати Tanstack Query DevTools",
        unCheckedChildren:"не відображати Tanstack Query DevTools",
        // checkedChildren:"displayDevtoolRQ",
        // unCheckedChildren:"doNotDisplayDevtoolRQ",
        tipLabel:"якщо активувати пресет, то буде відображатися DevTool React Query",
    },
    displayDevtoolRouter: {
        checkedChildren:"відображати Tanstack Router DevTools",
        unCheckedChildren:"не відображати Tanstack Router DevTools",
        // checkedChildren:"displayDevtoolRouter",
        // unCheckedChildren:"doNotDisplayDevtoolRouter",
        tipLabel:"якщо активувати пресет, то буде відображатися DevTool Tanstack Router",
    },


    displayOnlyActiveScenarios: {
        checkedChildren:"displayOnlyActive",
        unCheckedChildren:"displayAll",
        tipLabel:"якщо активувати, то будуть відображатися тільки активні сценарії",
    },

    displayOnlyActiveCalcConfigs: {
        checkedChildren:"displayOnlyActive",
        unCheckedChildren:"displayAll",
        tipLabel:"якщо активувати, то будуть відображатися тільки активні конфігурації",
    },

    downloadCalcDetailsReport: {
        // checkedChildren:"вивантажувати звіт з деталями перерахунку",
        // unCheckedChildren:"не вивантажувати звіт з деталями перерахунку",
        checkedChildren:"downloadReportWithCalcDetails",
        unCheckedChildren:"doNotDownloadReportWithCalcDetails"
    },


    displayHiddenFields: {
        // checkedChildren:"відобразити приховані колонки",
        // unCheckedChildren:"приховати приховані колонки",
        checkedChildren:"displayHiddenColumns",
        unCheckedChildren:"hideHiddenColumns"
    },

    sideMenuCollapsed: {
        // checkedChildren:"Скорочене бокове меню",
        // unCheckedChildren:"Повне бокове меню",
        checkedChildren:"collapsedSideMenu",
        unCheckedChildren:"openSideMenu",
    },

    switchToIntRefOnLink: {
        checkedChildren:"switchToIntRef",
        unCheckedChildren:"doNotSwitchToIntRef",

        tipLabel:"цей перемикач визначає, чи буде одразу після прив'язки " +
            "внутрішнього референта активуватися вкладка за списком внутрішніх референтів",
    },

    switchToExtRefOnLink: {
        checkedChildren:"switchToExtRef",
        unCheckedChildren:"doNotSwitchToExtRef",
        tipLabel:"цей перемикач визначає, чи буде одразу після прив'язки " +
            "зовнішнього референта активуватися вкладка за списком зовнішніх референтів",
    },

    // toolTipMode: {
    //     checkedChildren:"activeHints",
    //     unCheckedChildren:"inactiveHints",
    //     tipLabel:"якщо увімкнути режим підказки то вона (підказка) " +
    //         "відображатиметься при наведенні на елемент"
    // },

    rowSelectionType: {
        options:
            {
                radio:'radio',
                checkbox:'checkbox',
            },
        checkedChildren:"singularChoice",
        unCheckedChildren:"multipleChoice",
        tipLabel:"якщо увімкнути множинний вибір то можна " +
            "виконувати масові операції зі звітом в режимі 'каталог'"
    }

}