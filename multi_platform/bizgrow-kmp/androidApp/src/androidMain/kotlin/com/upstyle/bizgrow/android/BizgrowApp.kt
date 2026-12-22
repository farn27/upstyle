package com.upstyle.bizgrow.android

import android.app.Application
import com.upstyle.bizgrow.di.sharedModule
import org.koin.android.ext.koin.androidContext
import org.koin.core.context.startKoin
import org.koin.dsl.module

class BizgrowApp : Application() {
    override fun onCreate() {
        super.onCreate()
        com.upstyle.bizgrow.data.SessionRepository.serverBawaan = BuildConfig.SERVER_URL
        com.upstyle.bizgrow.data.SessionRepository.penyandi = PenyandiKeystore()
        startKoin {
            androidContext(this@BizgrowApp)
            modules(sharedModule, module { single { com.upstyle.bizgrow.ui.ConnectivityMonitor(androidContext()) } })
        }
    }
}
